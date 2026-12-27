# Mini Morning Brief

A small, fact-only pre-market brief app. Traders manage a watchlist of stocks, and the app turns end-of-day price data into calculated metrics, rule-based flags, and a plain template sentence for each stock.

It never recommends buy/sell/hold, price targets, or predictions.

## Project Structure

```text
├── importer/          # Python CSV validator & idempotent PostgreSQL loader
│   ├── import_csv.py
│   ├── test_import_csv.py
│   └── requirements.txt
├── api/               # NestJS + TypeScript backend API & brief engine
│   └── src/
│       ├── brief/     # Pure brief engine (brief-engine.ts), tests, service, controller
│       ├── db/        # pg pool wrapper and SQL migration runner
│       ├── migrations/# 001_init.sql
│       ├── instruments/
│       ├── watchlist/
│       └── health/
├── web/               # Next.js (App Router) + TypeScript + Tailwind CSS UI
│   └── src/
│       ├── app/       # / (Brief) and /watchlist
│       ├── components/
│       └── lib/
├── data/
│   └── sample_prices.csv
├── docker-compose.yml
└── .env.example
```

## Quick Start (Docker Compose)

```bash
cp .env.example .env
docker compose up --build
```

This brings up PostgreSQL, runs migrations, imports `data/sample_prices.csv` (and seeds a starter watchlist only if the watchlist table is empty), starts the API on `http://localhost:4000`, and starts the web app on `http://localhost:3000`.

## Local Setup (Without Docker)

### Prerequisites
- Node.js 22+
- Python 3.11+
- PostgreSQL 16+

### 1. Database & migrations

Create a database named `mini_morning_brief` (or set `DATABASE_URL` in `.env`), then:

```bash
cd api
npm install
npm run migrate:dev
```

### 2. Import sample data

```bash
cd importer
pip install -r requirements.txt
python import_csv.py \
  --file ../data/sample_prices.csv \
  --database-url postgresql://postgres:postgres@localhost:5432/mini_morning_brief \
  --seed-watchlist DELTAPOWER,FALCONIT,ALPHAENG,BHARATCHEM,GANGAPHARMA,HORIZONAUTO
```

Pass `--dry-run` to validate and inspect skipped rows without touching the database.

Running the import a second time creates zero duplicate rows and logs `already_existed=441`.

### 3. Run the API

```bash
cd api
# Ensure DATABASE_URL is set (copy ../.env.example to api/.env or export it)
npm run start:dev
```

API runs on `http://localhost:4000`.

### 4. Run the web app

```bash
cd web
npm install
# Optional: set NEXT_PUBLIC_API_URL=http://localhost:4000 in web/.env.local
npm run dev
```

Open `http://localhost:3000`.

## Running Tests

```bash
# Brief engine unit tests (Jest)
cd api && npm test

# CSV importer unit tests (Python unittest)
python -m unittest discover -s importer -v

# Type checks & production builds
cd api && npm run typecheck && npm run build
cd web && npm run typecheck && npm run build
```

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Health check (`SELECT 1` against PostgreSQL) |
| `GET` | `/instruments` | Lists available stocks with watchlist status, trading days, and latest close |
| `GET` | `/watchlist` | Lists stocks currently on the watchlist |
| `POST` | `/watchlist` | Body `{ "symbol": "CORALBANK" }`. Returns `201`, `400` on invalid body, `404` on unknown symbol, `409` if already added |
| `DELETE` | `/watchlist/:symbol` | Removes a stock from the watchlist. Returns `200`, or `404` if not on the watchlist |
| `GET` | `/brief?date=YYYY-MM-DD` | Returns the brief for the requested date (defaults to latest trading date). Returns `400` for invalid dates and `404` if no market data exists on that date |

## How Bad & Duplicate Rows Are Handled

Every row in `sample_prices.csv` is validated **before** deduplication:

1. Strict calendar date check (`YYYY-MM-DD`).
2. Non-empty `symbol` (trimmed and uppercased), `name`, and `sector`.
3. `open`, `high`, `low`, `close` must be present, finite decimals `> 0`.
4. `volume` must be present, integer `>= 0`.
5. OHLC consistency: `high >= low`, `high >= open/close`, `low <= open/close`.

**Why validate before deduplicating?** In the sample CSV, two invalid rows share `(symbol, date)` with valid rows later in the file. Skipping invalid rows first prevents a corrupt row from shadowing a valid one.

Results on `data/sample_prices.csv` (445 data rows):

| Line | Status | Reason |
| ---: | --- | --- |
| 145 | Skipped (invalid) | `BHARATCHEM` on `2026-12-11` is missing `volume` (valid row on line 176 is kept) |
| 153 | Skipped (duplicate) | Exact duplicate of line 7 (`ALPHAENG` on `2026-11-04`) |
| 322 | Skipped (invalid) | Invalid calendar date `2026-13-01` (`CORALBANK`) |
| 395 | Skipped (invalid) | `EVERGREENFMCG` on `2026-12-04` has `close = -5` and `high < low` (valid row on line 177 is kept) |

Final result: **441 valid unique rows loaded**, 3 invalid rows skipped, 1 duplicate skipped.

At the database layer, PostgreSQL enforces matching `CHECK` constraints and a composite primary key `(symbol, trade_date)`. Price inserts use `ON CONFLICT (symbol, trade_date) DO NOTHING` so repeat imports are safe and idempotent.

## Key Design Decisions

- **Pure brief engine (`api/src/brief/brief-engine.ts`)**: All calculations, flag rules, ordering, sector summary, and sentence templating live in pure functions with no framework or database imports, making them trivial to reason about and unit-test.
- **Exact date strings from PostgreSQL**: `node-pg` type parser overrides OID `1082` (`DATE`) to keep dates as `'YYYY-MM-DD'` strings so server timezones can never shift a trading day by ±1 day.
- **Missing trading day handling**: `GANGAPHARMA` has no row on `2026-12-04`. For that brief date it renders a `"No data for date"` card with its last traded date rather than copying a stale close. For subsequent dates, "previous 20 days" strictly means the 20 trading days *for that stock*.
- **Plain SQL migrations**: A minimal migration runner (`api/src/db/migrate.ts`) tracks applied SQL files in `schema_migrations` inside transactions—zero ORM magic, easy to inspect and modify.
- **Starter watchlist seeding**: The importer accepts `--seed-watchlist` and only populates it if `watchlist` is empty, so first-time deployments show a rich brief (Critical, Caution, Info, None, and Not enough history) while leaving two stocks (`CORALBANK`, `EVERGREENFMCG`) to test adding—without ever re-adding stocks a user deletes.
- **Optional extras included**:
  1. **Date picker** on the brief page (using `availableDates` from the API, synced to `?date=YYYY-MM-DD` in the URL).
  2. **Sector summary** strip at the top of the brief showing up/down/unchanged counts per sector.

## Deployment (Free Tier)

Recommended split:
- **PostgreSQL**: Neon or Supabase (free tier). Copy the connection string into `DATABASE_URL`.
- **Migrations & Data import**: Run `npm run migrate:dev` in `api/` and `python importer/import_csv.py ...` once against the hosted `DATABASE_URL`.
- **API**: Render or Railway (free tier), root directory `api/`, build command `npm install && npm run build`, start command `node dist/db/migrate.js && node dist/main.js`, env vars `DATABASE_URL`, `CORS_ORIGIN=https://<your-vercel-domain>`.
- **Web app**: Vercel (free tier), root directory `web/`, env var `NEXT_PUBLIC_API_URL=https://<your-api-domain>`.

## What I Would Improve With More Time

- Add API integration tests against a real PostgreSQL container (testing `POST /watchlist`, `DELETE /watchlist/:symbol`, `400`/`404`/`409` responses, and `GET /brief`).
- Add a GitHub Actions workflow running Python tests, Jest tests, typechecks, and builds on every push.
- Support explicit price corrections in the importer via a `--upsert` flag (updating rows only when explicitly intended and recording an audit trail).
- Add brief caching invalidated on watchlist changes and data imports if the dataset and watchlist grew significantly.
- Add multi-user authentication only when moving beyond a single-trader prototype.


