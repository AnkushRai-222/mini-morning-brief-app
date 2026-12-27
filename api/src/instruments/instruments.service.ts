import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../db/database.service';

export interface InstrumentListItem {
  symbol: string;
  name: string;
  sector: string;
  inWatchlist: boolean;
  tradingDays: number;
  latestDate: string | null;
  latestClose: number | null;
}

interface InstrumentRow {
  symbol: string;
  name: string;
  sector: string;
  in_watchlist: boolean;
  trading_days: string;
  latest_date: string | null;
  latest_close: string | null;
}

@Injectable()
export class InstrumentsService {
  constructor(private readonly db: DatabaseService) {}

  async listInstruments(): Promise<InstrumentListItem[]> {
    const result = await this.db.query<InstrumentRow>(
      `SELECT
         i.symbol,
         i.name,
         i.sector,
         (w.symbol IS NOT NULL) AS in_watchlist,
         COUNT(dp.trade_date) AS trading_days,
         MAX(dp.trade_date) AS latest_date,
         (
           SELECT dp2.close
           FROM daily_prices dp2
           WHERE dp2.symbol = i.symbol
           ORDER BY dp2.trade_date DESC
           LIMIT 1
         ) AS latest_close
       FROM instruments i
       LEFT JOIN watchlist w ON w.symbol = i.symbol
       LEFT JOIN daily_prices dp ON dp.symbol = i.symbol
       GROUP BY i.symbol, i.name, i.sector, w.symbol
       ORDER BY i.symbol ASC`,
    );

    return result.rows.map((row) => ({
      symbol: row.symbol,
      name: row.name,
      sector: row.sector,
      inWatchlist: row.in_watchlist,
      tradingDays: Number(row.trading_days),
      latestDate: row.latest_date,
      latestClose: row.latest_close === null ? null : Number(row.latest_close),
    }));
  }
}
