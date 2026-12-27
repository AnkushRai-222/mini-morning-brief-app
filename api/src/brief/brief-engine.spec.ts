import {
  buildBriefItems,
  buildBriefSummary,
  buildSectorSummary,
  buildSentence,
  calculateStockBrief,
  evaluateFlags,
  orderBriefItems,
} from './brief-engine';
import { BriefFacts, DailyPricePoint, StockHistory } from './brief.types';

function makeDate(offsetDays: number): string {
  const dt = new Date(Date.UTC(2026, 9, 1)); // 2026-10-01
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

function makeHistory(
  symbol: string,
  closes: number[],
  volumes?: number[],
  sector = 'Industrials',
): StockHistory {
  const prices: DailyPricePoint[] = closes.map((close, idx) => ({
    date: makeDate(idx),
    open: close,
    high: close + 2,
    low: Math.max(close - 2, 0.01),
    close,
    volume: volumes ? volumes[idx] : 1000,
  }));

  return {
    instrument: {
      symbol,
      name: `${symbol} Ltd`,
      sector,
    },
    prices,
  };
}

function makeFacts(overrides: Partial<BriefFacts> = {}): BriefFacts {
  return {
    close: 100,
    previousClose: 100,
    previousDate: '2026-10-20',
    dayChangePct: 0,
    volume: 1000,
    avgVolume20d: 1000,
    volumeRatio: 1,
    high20d: 105,
    low20d: 95,
    ...overrides,
  };
}

describe('brief-engine', () => {
  describe('calculateStockBrief', () => {
    it('calculates exact facts using the previous 20 trading days (excluding brief date)', () => {
      // 20 prior days closing at 100..119 (avg vol = 1000), brief day = 125, vol = 2500
      const closes = [...Array.from({ length: 20 }, (_, i) => 100 + i), 125];
      const volumes = [...Array.from({ length: 20 }, () => 1000), 2500];
      const stock = makeHistory('ALPHAENG', closes, volumes);
      // Shuffle rows to prove engine does not rely on input order
      stock.prices.reverse();
      const briefDate = makeDate(20);

      const item = calculateStockBrief(stock, briefDate);

      expect(item.status).toBe('OK');
      expect(item.facts).not.toBeNull();
      expect(item.facts?.close).toBe(125);
      expect(item.facts?.previousClose).toBe(119);
      expect(item.facts?.previousDate).toBe(makeDate(19));
      expect(item.facts?.dayChangePct).toBeCloseTo(((125 - 119) / 119) * 100, 4);
      expect(item.facts?.avgVolume20d).toBe(1000);
      expect(item.facts?.volumeRatio).toBe(2.5);
      // Must exclude the brief date's close (125)
      expect(item.facts?.high20d).toBe(119);
      expect(item.facts?.low20d).toBe(100);
      expect(item.flags.map((f) => f.code)).toEqual([
        'LARGE_MOVE',
        'VOLUME_SPIKE',
        'NEW_20D_HIGH',
      ]);
      expect(item.highestFlagLevel).toBe('CRITICAL');
    });

    it('returns "Not enough history" with no flags when fewer than 21 trading days exist', () => {
      const stock = makeHistory('HORIZONAUTO', Array.from({ length: 20 }, () => 400));
      const briefDate = makeDate(19);

      const item = calculateStockBrief(stock, briefDate);

      expect(item.status).toBe('INSUFFICIENT_HISTORY');
      expect(item.sentence).toBe('Not enough history');
      expect(item.facts).toBeNull();
      expect(item.flags).toEqual([]);
      expect(item.highestFlagLevel).toBeNull();
      expect(item.historyDays).toBe(20);
      expect(item.requiredHistoryDays).toBe(21);
    });

    it('computes facts normally once exactly 21 trading days exist', () => {
      const stock = makeHistory('READY', Array.from({ length: 21 }, () => 100));
      const item = calculateStockBrief(stock, makeDate(20));

      expect(item.status).toBe('OK');
      expect(item.facts?.dayChangePct).toBe(0);
      expect(item.flags).toEqual([]);
    });

    it('ignores rows after the requested brief date', () => {
      const closes = [...Array.from({ length: 20 }, () => 100), 103, 500];
      const stock = makeHistory('PASTDATE', closes);
      const item = calculateStockBrief(stock, makeDate(20));

      expect(item.status).toBe('OK');
      expect(item.facts?.close).toBe(103);
      expect(item.facts?.dayChangePct).toBeCloseTo(3, 4);
    });

    it('returns NO_DATA_FOR_DATE when stock did not trade on the brief date', () => {
      const stock = makeHistory('GANGAPHARMA', Array.from({ length: 25 }, () => 800));
      const missingDate = '2026-12-04';

      const item = calculateStockBrief(stock, missingDate);

      expect(item.status).toBe('NO_DATA_FOR_DATE');
      expect(item.flags).toEqual([]);
      expect(item.lastTradedDate).toBe(makeDate(24));
    });

    it('handles zero 20-day average volume safely without NaN or Infinity', () => {
      const closes = [...Array.from({ length: 20 }, () => 100), 101];
      const volumes = [...Array.from({ length: 20 }, () => 0), 500];
      const stock = makeHistory('ZEROVOL', closes, volumes);

      const item = calculateStockBrief(stock, makeDate(20));

      expect(item.status).toBe('OK');
      expect(item.facts?.volumeRatio).toBeNull();
      expect(item.flags.some((f) => f.code === 'VOLUME_SPIKE')).toBe(false);
      expect(item.sentence).toBe('ZEROVOL closed at ₹101.00, up 1.00%.');
    });
  });

  describe('evaluateFlags', () => {
    it('flags Large move (Critical) at >= 5% up or down and not below', () => {
      expect(evaluateFlags(makeFacts({ dayChangePct: 5.0 }))).toEqual([
        { code: 'LARGE_MOVE', label: 'Large move', level: 'CRITICAL' },
      ]);
      expect(evaluateFlags(makeFacts({ dayChangePct: -5.0 }))).toEqual([
        { code: 'LARGE_MOVE', label: 'Large move', level: 'CRITICAL' },
      ]);
      expect(evaluateFlags(makeFacts({ dayChangePct: 4.99 }))).toEqual([
        { code: 'NOTABLE_MOVE', label: 'Notable move', level: 'CAUTION' },
      ]);
    });

    it('flags Notable move (Caution) for 2% <= |move| < 5%', () => {
      expect(evaluateFlags(makeFacts({ dayChangePct: 2.0 }))).toEqual([
        { code: 'NOTABLE_MOVE', label: 'Notable move', level: 'CAUTION' },
      ]);
      expect(evaluateFlags(makeFacts({ dayChangePct: -2.5 }))).toEqual([
        { code: 'NOTABLE_MOVE', label: 'Notable move', level: 'CAUTION' },
      ]);
      expect(evaluateFlags(makeFacts({ dayChangePct: 1.99 }))).toEqual([]);
      expect(evaluateFlags(makeFacts({ dayChangePct: -1.99 }))).toEqual([]);
    });

    it('flags Volume spike (Caution) at volumeRatio >= 2.0', () => {
      expect(evaluateFlags(makeFacts({ volumeRatio: 2.0 }))).toEqual([
        { code: 'VOLUME_SPIKE', label: 'Volume spike', level: 'CAUTION' },
      ]);
      expect(evaluateFlags(makeFacts({ volumeRatio: 1.99 }))).toEqual([]);
    });

    it('flags New 20-day high/low strictly beyond previous 20-day closes', () => {
      expect(evaluateFlags(makeFacts({ close: 105, high20d: 105 }))).toEqual([]);
      expect(evaluateFlags(makeFacts({ close: 105.01, high20d: 105 }))).toEqual([
        { code: 'NEW_20D_HIGH', label: 'New 20-day high', level: 'INFO' },
      ]);
      expect(evaluateFlags(makeFacts({ close: 95, low20d: 95 }))).toEqual([]);
      expect(evaluateFlags(makeFacts({ close: 94.99, low20d: 95 }))).toEqual([
        { code: 'NEW_20D_LOW', label: 'New 20-day low', level: 'INFO' },
      ]);
    });

    it('allows multiple flags simultaneously', () => {
      const flags = evaluateFlags(
        makeFacts({
          close: 1412.71,
          dayChangePct: 3.2,
          volumeRatio: 2.64,
          high20d: 1385.55,
          low20d: 1274.0,
        }),
      );
      expect(flags.map((f) => f.code)).toEqual([
        'NOTABLE_MOVE',
        'VOLUME_SPIKE',
        'NEW_20D_HIGH',
      ]);
    });
  });

  describe('orderBriefItems', () => {
    it('orders by Critical, Caution, Info, none, then absolute day change descending', () => {
      const briefDate = makeDate(20);
      // Range 95..105 across prior 20 days (last day 100) so ±1.5% stays inside the 20-day range
      const base = [
        95, 105, ...Array.from({ length: 18 }, () => 100),
      ];
      const stocks: StockHistory[] = [
        // None, 0.5%
        makeHistory('NONE_SMALL', [...base, 100.5]),
        // None, -1.5%
        makeHistory('NONE_BIG', [...base, 98.5]),
        // Info only (new high at 101 vs flat 20d high 100), 1.0%
        makeHistory('INFO_ONLY', [...Array.from({ length: 20 }, () => 100), 101]),
        // Caution (volume spike), 0.2%
        makeHistory(
          'CAUTION_SMALL',
          [...base, 100.2],
          [...Array.from({ length: 20 }, () => 1000), 2500],
        ),
        // Caution (notable move), -3.5%
        makeHistory('CAUTION_BIG', [...base, 96.5]),
        // Critical, 5.2%
        makeHistory('CRIT_SMALL', [...base, 105.2]),
        // Critical, -7.0%
        makeHistory('CRIT_BIG', [...base, 93]),
        // Insufficient history
        makeHistory('SHORT_HIST', Array.from({ length: 10 }, () => 100)),
      ];

      // Note: makeHistory('SHORT_HIST') ends on makeDate(9), so extend to briefDate with 10 rows
      stocks[7].prices = Array.from({ length: 10 }, (_, i) => ({
        date: makeDate(11 + i),
        open: 100,
        high: 101,
        low: 99,
        close: 100,
        volume: 1000,
      }));

      const ordered = buildBriefItems(stocks, briefDate);
      expect(ordered.map((i) => i.symbol)).toEqual([
        'CRIT_BIG',
        'CRIT_SMALL',
        'CAUTION_BIG',
        'CAUTION_SMALL',
        'INFO_ONLY',
        'NONE_BIG',
        'NONE_SMALL',
        'SHORT_HIST',
      ]);

      // Confirm explicit orderBriefItems call is stable
      expect(orderBriefItems(ordered).map((i) => i.symbol)).toEqual(
        ordered.map((i) => i.symbol),
      );
    });
  });

  describe('buildSentence', () => {
    it('formats positive, negative, and unchanged sentences factually', () => {
      const up = buildSentence(
        'ALPHAENG',
        makeFacts({ close: 1412.71, dayChangePct: 3.2, volumeRatio: 2.64 }),
      );
      expect(up).toBe(
        'ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.6 times its 20-day average volume.',
      );

      const down = buildSentence(
        'DELTAPOWER',
        makeFacts({ close: 337.43, dayChangePct: -6.4, volumeRatio: 3.06 }),
      );
      expect(down).toBe(
        'DELTAPOWER closed at ₹337.43, down 6.40%, on 3.1 times its 20-day average volume.',
      );

      const flat = buildSentence(
        'EVERGREENFMCG',
        makeFacts({ close: 1827.5, dayChangePct: -0.001, volumeRatio: 1.11 }),
      );
      expect(flat).toBe(
        'EVERGREENFMCG closed unchanged at ₹1,827.50, on 1.1 times its 20-day average volume.',
      );

      for (const s of [up, down, flat]) {
        expect(s.toLowerCase()).not.toMatch(/\b(buy|sell|hold|target|predict)\b/);
      }
    });
  });

  describe('summary helpers', () => {
    it('aggregates flag counts and sector up/down/unchanged counts', () => {
      const base = Array.from({ length: 20 }, () => 100);
      const briefDate = makeDate(20);
      const items = buildBriefItems(
        [
          makeHistory('A', [...base, 106], undefined, 'IT'),
          makeHistory('B', [...base, 98], undefined, 'IT'),
          makeHistory('C', [...base, 100], undefined, 'IT'),
          makeHistory('D', [...base, 97], undefined, 'Power'),
        ],
        briefDate,
      );

      const summary = buildBriefSummary(items);
      expect(summary).toEqual({
        total: 4,
        critical: 1,
        caution: 2,
        info: 0,
        none: 1,
        insufficientHistory: 0,
        noDataForDate: 0,
      });

      const sectors = buildSectorSummary(items);
      expect(sectors).toEqual([
        { sector: 'IT', up: 1, down: 1, unchanged: 1, other: 0, total: 3 },
        { sector: 'Power', up: 0, down: 1, unchanged: 0, other: 0, total: 1 },
      ]);
    });
  });
});
