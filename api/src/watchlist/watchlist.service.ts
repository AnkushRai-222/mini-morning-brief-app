import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../db/database.service';

export interface WatchlistItem {
  symbol: string;
  name: string;
  sector: string;
  addedAt: string;
}

interface WatchlistRow {
  symbol: string;
  name: string;
  sector: string;
  added_at: Date;
}

@Injectable()
export class WatchlistService {
  constructor(private readonly db: DatabaseService) {}

  async list(): Promise<WatchlistItem[]> {
    const result = await this.db.query<WatchlistRow>(
      `SELECT i.symbol, i.name, i.sector, w.added_at
       FROM watchlist w
       JOIN instruments i ON i.symbol = w.symbol
       ORDER BY i.symbol ASC`,
    );

    return result.rows.map((row) => ({
      symbol: row.symbol,
      name: row.name,
      sector: row.sector,
      addedAt: row.added_at.toISOString(),
    }));
  }

  async add(rawSymbol: string): Promise<WatchlistItem> {
    const symbol = rawSymbol.trim().toUpperCase();

    const instrument = await this.db.query<{
      symbol: string;
      name: string;
      sector: string;
    }>(`SELECT symbol, name, sector FROM instruments WHERE symbol = $1`, [
      symbol,
    ]);

    if (instrument.rowCount === 0) {
      throw new NotFoundException(`Unknown symbol '${symbol}'.`);
    }

    const inserted = await this.db.query<{ added_at: Date }>(
      `INSERT INTO watchlist (symbol)
       VALUES ($1)
       ON CONFLICT (symbol) DO NOTHING
       RETURNING added_at`,
      [symbol],
    );

    if (inserted.rowCount === 0) {
      throw new ConflictException(`'${symbol}' is already on the watchlist.`);
    }

    const row = instrument.rows[0];
    return {
      symbol: row.symbol,
      name: row.name,
      sector: row.sector,
      addedAt: inserted.rows[0].added_at.toISOString(),
    };
  }

  async remove(rawSymbol: string): Promise<{ symbol: string; removed: true }> {
    const symbol = rawSymbol.trim().toUpperCase();

    const result = await this.db.query(
      `DELETE FROM watchlist WHERE symbol = $1`,
      [symbol],
    );

    if (!result.rowCount || result.rowCount === 0) {
      throw new NotFoundException(`'${symbol}' is not on the watchlist.`);
    }

    return { symbol, removed: true };
  }
}
