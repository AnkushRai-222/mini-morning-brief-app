import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../db/database.service';
import {
  buildBriefItems,
  buildBriefSummary,
  buildSectorSummary,
} from './brief-engine';
import { BriefResponse, StockHistory } from './brief.types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() + 1 === month &&
    dt.getUTCDate() === day
  );
}

interface WatchlistRow {
  symbol: string;
  name: string;
  sector: string;
}

interface PriceRow {
  symbol: string;
  trade_date: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

@Injectable()
export class BriefService {
  constructor(private readonly db: DatabaseService) {}

  async getBrief(requestedDate?: string): Promise<BriefResponse> {
    if (requestedDate !== undefined && !isValidIsoDate(requestedDate)) {
      throw new BadRequestException(
        `Invalid date '${requestedDate}'. Expected a valid calendar date in YYYY-MM-DD format.`,
      );
    }

    const datesResult = await this.db.query<{ trade_date: string }>(
      `SELECT DISTINCT trade_date
       FROM daily_prices
       ORDER BY trade_date DESC`,
    );
    const availableDates = datesResult.rows.map((r) => r.trade_date);

    if (availableDates.length === 0) {
      throw new NotFoundException(
        'No market data has been imported yet. Run the CSV importer first.',
      );
    }

    const latestDate = availableDates[0];
    const earliestDate = availableDates[availableDates.length - 1];
    const dataDate = requestedDate ?? latestDate;

    if (!availableDates.includes(dataDate)) {
      throw new NotFoundException({
        message: `No market data found for date ${dataDate}.`,
        requestedDate: dataDate,
        earliestDate,
        latestDate,
      });
    }

    const watchlistResult = await this.db.query<WatchlistRow>(
      `SELECT i.symbol, i.name, i.sector
       FROM watchlist w
       JOIN instruments i ON i.symbol = w.symbol
       ORDER BY i.symbol ASC`,
    );

    if (watchlistResult.rows.length === 0) {
      return {
        dataDate,
        earliestDate,
        latestDate,
        availableDates,
        summary: buildBriefSummary([]),
        sectors: [],
        items: [],
      };
    }

    const symbols = watchlistResult.rows.map((r) => r.symbol);

    const pricesResult = await this.db.query<PriceRow>(
      `SELECT symbol, trade_date, open, high, low, close, volume
       FROM daily_prices
       WHERE symbol = ANY($1::text[])
         AND trade_date <= $2::date
       ORDER BY symbol ASC, trade_date ASC`,
      [symbols, dataDate],
    );

    const bySymbol = new Map<string, StockHistory>();
    for (const row of watchlistResult.rows) {
      bySymbol.set(row.symbol, {
        instrument: {
          symbol: row.symbol,
          name: row.name,
          sector: row.sector,
        },
        prices: [],
      });
    }

    for (const row of pricesResult.rows) {
      const entry = bySymbol.get(row.symbol);
      if (!entry) continue;
      entry.prices.push({
        date: row.trade_date,
        open: Number(row.open),
        high: Number(row.high),
        low: Number(row.low),
        close: Number(row.close),
        volume: Number(row.volume),
      });
    }

    const items = buildBriefItems([...bySymbol.values()], dataDate);

    return {
      dataDate,
      earliestDate,
      latestDate,
      availableDates,
      summary: buildBriefSummary(items),
      sectors: buildSectorSummary(items),
      items,
    };
  }
}
