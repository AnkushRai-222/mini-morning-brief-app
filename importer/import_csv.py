"""Idempotent CSV importer for Mini Morning Brief end-of-day price data.

Reads a CSV of daily OHLCV rows, validates every row before deduplication,
logs every skipped row with its reason, and inserts valid rows into PostgreSQL
without creating duplicates on repeat runs.
"""

from __future__ import annotations

import argparse
import csv
import logging
import os
import sys
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Iterable, TextIO

REQUIRED_COLUMNS = (
    "date",
    "symbol",
    "name",
    "sector",
    "open",
    "high",
    "low",
    "close",
    "volume",
)

logger = logging.getLogger("importer")


@dataclass(frozen=True)
class PriceRow:
    trade_date: date
    symbol: str
    name: str
    sector: str
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int


@dataclass
class ParseResult:
    valid_rows: list[PriceRow]
    total_rows: int = 0
    invalid_rows: int = 0
    duplicate_rows: int = 0
    skipped: list[tuple[int, str, str]] = None  # type: ignore[assignment]

    def __post_init__(self) -> None:
        if self.skipped is None:
            self.skipped = []


def parse_iso_date(raw: str) -> date:
    """Parse strict YYYY-MM-DD calendar date (rejects values like 2026-13-01)."""
    if len(raw) != 10:
        raise ValueError(f"invalid date format '{raw}' (expected YYYY-MM-DD)")
    parsed = datetime.strptime(raw, "%Y-%m-%d").date()
    if parsed.isoformat() != raw:
        raise ValueError(f"invalid date '{raw}'")
    return parsed


def parse_positive_decimal(raw: str, field: str) -> Decimal:
    if raw == "":
        raise ValueError(f"missing {field}")
    try:
        value = Decimal(raw)
    except InvalidOperation as exc:
        raise ValueError(f"non-numeric {field} '{raw}'") from exc
    if not value.is_finite():
        raise ValueError(f"non-finite {field} '{raw}'")
    if value <= 0:
        raise ValueError(f"{field} must be positive (got {raw})")
    return value


def parse_volume(raw: str) -> int:
    if raw == "":
        raise ValueError("missing volume")
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"non-integer volume '{raw}'") from exc
    if value < 0:
        raise ValueError(f"volume cannot be negative (got {raw})")
    return value


def validate_row(row: dict[str, str | None]) -> tuple[PriceRow | None, list[str]]:
    """Validate a single CSV dict row. Returns (PriceRow, []) or (None, reasons)."""
    reasons: list[str] = []

    raw_date = (row.get("date") or "").strip()
    raw_symbol = (row.get("symbol") or "").strip().upper()
    raw_name = (row.get("name") or "").strip()
    raw_sector = (row.get("sector") or "").strip()

    parsed_date: date | None = None
    try:
        parsed_date = parse_iso_date(raw_date)
    except ValueError as exc:
        reasons.append(str(exc))

    if not raw_symbol:
        reasons.append("missing symbol")
    if not raw_name:
        reasons.append("missing name")
    if not raw_sector:
        reasons.append("missing sector")

    prices: dict[str, Decimal] = {}
    for field in ("open", "high", "low", "close"):
        try:
            prices[field] = parse_positive_decimal((row.get(field) or "").strip(), field)
        except ValueError as exc:
            reasons.append(str(exc))

    volume: int | None = None
    try:
        volume = parse_volume((row.get("volume") or "").strip())
    except ValueError as exc:
        reasons.append(str(exc))

    if len(prices) == 4:
        o, h, l, c = prices["open"], prices["high"], prices["low"], prices["close"]
        if h < l:
            reasons.append(f"high ({h}) < low ({l})")
        if h < o or h < c:
            reasons.append(f"high ({h}) < open/close ({o}/{c})")
        if l > o or l > c:
            reasons.append(f"low ({l}) > open/close ({o}/{c})")

    if reasons or parsed_date is None or volume is None:
        return None, reasons

    return (
        PriceRow(
            trade_date=parsed_date,
            symbol=raw_symbol,
            name=raw_name,
            sector=raw_sector,
            open=prices["open"],
            high=prices["high"],
            low=prices["low"],
            close=prices["close"],
            volume=volume,
        ),
        [],
    )


def parse_csv(stream: TextIO) -> ParseResult:
    """Parse and validate CSV rows, deduplicating only among valid rows.

    Validating before deduplicating ensures a corrupt row for (symbol, date)
    cannot shadow a valid row that appears later in the file.
    """
    reader = csv.DictReader(stream)
    if reader.fieldnames is None:
        raise ValueError("CSV file is empty or missing header row")

    normalized_headers = [h.strip() for h in reader.fieldnames if h is not None]
    missing_cols = [col for col in REQUIRED_COLUMNS if col not in normalized_headers]
    if missing_cols:
        raise ValueError(f"CSV is missing required columns: {', '.join(missing_cols)}")

    result = ParseResult(valid_rows=[])
    seen: dict[tuple[str, date], PriceRow] = {}

    for line_no, raw_row in enumerate(reader, start=2):
        # Skip completely empty trailing lines.
        if all((v or "").strip() == "" for v in raw_row.values()):
            continue

        result.total_rows += 1
        cleaned = {k.strip(): v for k, v in raw_row.items() if k is not None}
        raw_preview = ",".join((cleaned.get(col) or "") for col in REQUIRED_COLUMNS)

        if None in raw_row and raw_row[None]:
            reason = f"extra unexpected columns: {raw_row[None]}"
            result.invalid_rows += 1
            result.skipped.append((line_no, reason, raw_preview))
            logger.warning("SKIP line %d [invalid]: %s | row=%s", line_no, reason, raw_preview)
            continue

        price_row, reasons = validate_row(cleaned)
        if price_row is None:
            reason = "; ".join(reasons)
            result.invalid_rows += 1
            result.skipped.append((line_no, reason, raw_preview))
            logger.warning("SKIP line %d [invalid]: %s | row=%s", line_no, reason, raw_preview)
            continue

        key = (price_row.symbol, price_row.trade_date)
        if key in seen:
            existing = seen[key]
            kind = "exact duplicate" if existing == price_row else "conflicting duplicate (kept first valid row)"
            reason = f"{kind} for {price_row.symbol} on {price_row.trade_date.isoformat()}"
            result.duplicate_rows += 1
            result.skipped.append((line_no, reason, raw_preview))
            logger.warning("SKIP line %d [duplicate]: %s | row=%s", line_no, reason, raw_preview)
            continue

        seen[key] = price_row
        result.valid_rows.append(price_row)

    return result


def load_into_postgres(rows: Iterable[PriceRow], database_url: str) -> tuple[int, int]:
    """Insert instruments and daily_prices idempotently.

    Returns (prices_inserted, prices_already_existed).
    """
    import psycopg

    row_list = list(rows)
    if not row_list:
        return 0, 0

    instruments: dict[str, tuple[str, str, str]] = {}
    for r in row_list:
        instruments[r.symbol] = (r.symbol, r.name, r.sector)

    inserted = 0
    existed = 0

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.executemany(
                """
                INSERT INTO instruments (symbol, name, sector)
                VALUES (%s, %s, %s)
                ON CONFLICT (symbol) DO UPDATE
                  SET name = EXCLUDED.name,
                      sector = EXCLUDED.sector
                """,
                list(instruments.values()),
            )

            for r in row_list:
                cur.execute(
                    """
                    INSERT INTO daily_prices (symbol, trade_date, open, high, low, close, volume)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (symbol, trade_date) DO NOTHING
                    """,
                    (r.symbol, r.trade_date, r.open, r.high, r.low, r.close, r.volume),
                )
                if cur.rowcount == 1:
                    inserted += 1
                else:
                    existed += 1

        conn.commit()

    return inserted, existed


def seed_default_watchlist(database_url: str, symbols: list[str]) -> int:
    """Seed watchlist only when it is currently empty so user removals persist."""
    import psycopg

    cleaned = [s.strip().upper() for s in symbols if s.strip()]
    if not cleaned:
        return 0

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM watchlist")
            count_row = cur.fetchone()
            if count_row and count_row[0] > 0:
                logger.info(
                    "Watchlist already has %d stock(s); skipping default seed.",
                    count_row[0],
                )
                return 0

            seeded = 0
            for symbol in cleaned:
                cur.execute(
                    """
                    INSERT INTO watchlist (symbol)
                    SELECT i.symbol
                    FROM instruments i
                    WHERE i.symbol = %s
                    ON CONFLICT (symbol) DO NOTHING
                    """,
                    (symbol,),
                )
                seeded += cur.rowcount

        conn.commit()

    return seeded


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Import EOD market CSV into PostgreSQL.")
    parser.add_argument(
        "--file",
        default=os.environ.get("CSV_PATH", "data/sample_prices.csv"),
        help="Path to the input CSV file (default: CSV_PATH or data/sample_prices.csv)",
    )
    parser.add_argument(
        "--database-url",
        default=os.environ.get("DATABASE_URL"),
        help="PostgreSQL connection string (default: DATABASE_URL env var)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and log skipped rows without writing to PostgreSQL",
    )
    parser.add_argument(
        "--seed-watchlist",
        default=os.environ.get("SEED_WATCHLIST", ""),
        help="Comma-separated symbols to add only if the watchlist is empty",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    args = build_arg_parser().parse_args(argv)
    csv_path = Path(args.file)
    if not csv_path.exists():
        logger.error("CSV file not found: %s", csv_path)
        return 1

    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        result = parse_csv(handle)

    logger.info(
        "Parsed %s: total=%d valid=%d invalid=%d duplicate=%d",
        csv_path,
        result.total_rows,
        len(result.valid_rows),
        result.invalid_rows,
        result.duplicate_rows,
    )

    if args.dry_run:
        logger.info("Dry run enabled; skipping database write.")
        return 0

    if not args.database_url:
        logger.error("DATABASE_URL is required unless --dry-run is specified.")
        return 1

    inserted, existed = load_into_postgres(result.valid_rows, args.database_url)
    logger.info(
        "Database import complete: inserted=%d already_existed=%d",
        inserted,
        existed,
    )

    if args.seed_watchlist:
        symbols = args.seed_watchlist.split(",")
        seeded = seed_default_watchlist(args.database_url, symbols)
        if seeded > 0:
            logger.info("Seeded default watchlist with %d stock(s).", seeded)
    return 0


if __name__ == "__main__":
    sys.exit(main())
