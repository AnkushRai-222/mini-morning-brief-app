import {
  BriefFacts,
  BriefFlag,
  BriefItem,
  BriefSummary,
  DailyPricePoint,
  FlagLevel,
  SectorSummaryItem,
  StockHistory,
} from './brief.types';

export const LOOKBACK_DAYS = 20;
export const MIN_HISTORY_DAYS = LOOKBACK_DAYS + 1;
export const LARGE_MOVE_PCT = 5;
export const NOTABLE_MOVE_PCT = 2;
export const VOLUME_SPIKE_RATIO = 2.0;

const FLAG_PRIORITY: Record<FlagLevel, number> = {
  CRITICAL: 3,
  CAUTION: 2,
  INFO: 1,
};

const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatInr(amount: number): string {
  return `₹${inrFormatter.format(amount)}`;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Evaluates written brief rules against computed facts.
 * Multiple flags can apply simultaneously; thresholds follow the spec strictly.
 */
export function evaluateFlags(facts: BriefFacts): BriefFlag[] {
  const flags: BriefFlag[] = [];
  const absMove = Math.abs(facts.dayChangePct);

  if (absMove >= LARGE_MOVE_PCT) {
    flags.push({
      code: 'LARGE_MOVE',
      label: 'Large move',
      level: 'CRITICAL',
    });
  } else if (absMove >= NOTABLE_MOVE_PCT) {
    flags.push({
      code: 'NOTABLE_MOVE',
      label: 'Notable move',
      level: 'CAUTION',
    });
  }

  if (facts.volumeRatio !== null && facts.volumeRatio >= VOLUME_SPIKE_RATIO) {
    flags.push({
      code: 'VOLUME_SPIKE',
      label: 'Volume spike',
      level: 'CAUTION',
    });
  }

  if (facts.close > facts.high20d) {
    flags.push({
      code: 'NEW_20D_HIGH',
      label: 'New 20-day high',
      level: 'INFO',
    });
  }

  if (facts.close < facts.low20d) {
    flags.push({
      code: 'NEW_20D_LOW',
      label: 'New 20-day low',
      level: 'INFO',
    });
  }

  return flags;
}

export function getHighestFlagLevel(flags: BriefFlag[]): FlagLevel | null {
  if (flags.length === 0) return null;
  return flags.reduce<FlagLevel>((highest, flag) => {
    return FLAG_PRIORITY[flag.level] > FLAG_PRIORITY[highest]
      ? flag.level
      : highest;
  }, flags[0].level);
}

/**
 * Deterministic, fact-only sentence template. Never gives advice or forecasts.
 */
export function buildSentence(symbol: string, facts: BriefFacts): string {
  const closeText = formatInr(facts.close);
  const roundedChange = roundTo(facts.dayChangePct, 2);

  let moveText: string;
  if (Math.abs(roundedChange) === 0) {
    moveText = 'closed unchanged at';
  } else if (roundedChange > 0) {
    moveText = `closed at ${closeText}, up ${roundedChange.toFixed(2)}%,`;
  } else {
    moveText = `closed at ${closeText}, down ${Math.abs(roundedChange).toFixed(2)}%,`;
  }

  const base =
    Math.abs(roundedChange) === 0
      ? `${symbol} ${moveText} ${closeText},`
      : `${symbol} ${moveText}`;

  if (facts.volumeRatio === null) {
    return `${base.replace(/,$/, '')}.`;
  }

  return `${base} on ${facts.volumeRatio.toFixed(1)} times its 20-day average volume.`;
}

function sortAscendingByDate(prices: DailyPricePoint[]): DailyPricePoint[] {
  return [...prices].sort((a, b) => a.date.localeCompare(b.date));
}

export function calculateStockBrief(
  stock: StockHistory,
  briefDate: string,
): BriefItem {
  const sortedUpToDate = sortAscendingByDate(stock.prices).filter(
    (p) => p.date <= briefDate,
  );
  const lastRow = sortedUpToDate[sortedUpToDate.length - 1] ?? null;

  if (!lastRow || lastRow.date !== briefDate) {
    return {
      symbol: stock.instrument.symbol,
      name: stock.instrument.name,
      sector: stock.instrument.sector,
      status: 'NO_DATA_FOR_DATE',
      facts: null,
      flags: [],
      highestFlagLevel: null,
      sentence: lastRow
        ? `No trading data on ${briefDate} (last traded ${lastRow.date}).`
        : `No trading data on ${briefDate}.`,
      historyDays: sortedUpToDate.length,
      requiredHistoryDays: MIN_HISTORY_DAYS,
      lastTradedDate: lastRow ? lastRow.date : null,
    };
  }

  if (sortedUpToDate.length < MIN_HISTORY_DAYS) {
    return {
      symbol: stock.instrument.symbol,
      name: stock.instrument.name,
      sector: stock.instrument.sector,
      status: 'INSUFFICIENT_HISTORY',
      facts: null,
      flags: [],
      highestFlagLevel: null,
      sentence: 'Not enough history',
      historyDays: sortedUpToDate.length,
      requiredHistoryDays: MIN_HISTORY_DAYS,
      lastTradedDate: lastRow.date,
    };
  }

  const current = sortedUpToDate[sortedUpToDate.length - 1];
  const previous = sortedUpToDate[sortedUpToDate.length - 2];
  // Previous 20 trading days for this stock, excluding the brief date itself.
  const prev20 = sortedUpToDate.slice(-(LOOKBACK_DAYS + 1), -1);

  const dayChangePct = ((current.close - previous.close) / previous.close) * 100;
  const totalVolume20d = prev20.reduce((sum, row) => sum + row.volume, 0);
  const avgVolume20d = totalVolume20d / LOOKBACK_DAYS;
  const volumeRatio = avgVolume20d > 0 ? current.volume / avgVolume20d : null;
  const closes20d = prev20.map((row) => row.close);
  const high20d = Math.max(...closes20d);
  const low20d = Math.min(...closes20d);

  const facts: BriefFacts = {
    close: roundTo(current.close, 2),
    previousClose: roundTo(previous.close, 2),
    previousDate: previous.date,
    dayChangePct: roundTo(dayChangePct, 4),
    volume: current.volume,
    avgVolume20d: roundTo(avgVolume20d, 2),
    volumeRatio: volumeRatio === null ? null : roundTo(volumeRatio, 4),
    high20d: roundTo(high20d, 2),
    low20d: roundTo(low20d, 2),
  };

  const flags = evaluateFlags(facts);
  const highestFlagLevel = getHighestFlagLevel(flags);

  return {
    symbol: stock.instrument.symbol,
    name: stock.instrument.name,
    sector: stock.instrument.sector,
    status: 'OK',
    facts,
    flags,
    highestFlagLevel,
    sentence: buildSentence(stock.instrument.symbol, facts),
    historyDays: sortedUpToDate.length,
    requiredHistoryDays: MIN_HISTORY_DAYS,
    lastTradedDate: current.date,
  };
}

const STATUS_RANK: Record<BriefItem['status'], number> = {
  OK: 2,
  INSUFFICIENT_HISTORY: 1,
  NO_DATA_FOR_DATE: 0,
};

/**
 * Orders cards by highest flag level (Critical, Caution, Info, none),
 * then by absolute day change descending, with a deterministic tie-breaker.
 */
export function orderBriefItems(items: BriefItem[]): BriefItem[] {
  return [...items].sort((a, b) => {
    const levelA = a.highestFlagLevel ? FLAG_PRIORITY[a.highestFlagLevel] : 0;
    const levelB = b.highestFlagLevel ? FLAG_PRIORITY[b.highestFlagLevel] : 0;
    if (levelB !== levelA) return levelB - levelA;

    const moveA = a.facts ? Math.abs(a.facts.dayChangePct) : -1;
    const moveB = b.facts ? Math.abs(b.facts.dayChangePct) : -1;
    if (moveB !== moveA) return moveB - moveA;

    if (STATUS_RANK[b.status] !== STATUS_RANK[a.status]) {
      return STATUS_RANK[b.status] - STATUS_RANK[a.status];
    }

    return a.symbol.localeCompare(b.symbol);
  });
}

export function buildSectorSummary(items: BriefItem[]): SectorSummaryItem[] {
  const bySector = new Map<string, SectorSummaryItem>();

  for (const item of items) {
    let entry = bySector.get(item.sector);
    if (!entry) {
      entry = {
        sector: item.sector,
        up: 0,
        down: 0,
        unchanged: 0,
        other: 0,
        total: 0,
      };
      bySector.set(item.sector, entry);
    }

    entry.total += 1;
    if (item.status !== 'OK' || !item.facts) {
      entry.other += 1;
      continue;
    }

    const rounded = roundTo(item.facts.dayChangePct, 2);
    if (rounded > 0) entry.up += 1;
    else if (rounded < 0) entry.down += 1;
    else entry.unchanged += 1;
  }

  return [...bySector.values()].sort((a, b) =>
    a.sector.localeCompare(b.sector),
  );
}

export function buildBriefSummary(items: BriefItem[]): BriefSummary {
  const summary: BriefSummary = {
    total: items.length,
    critical: 0,
    caution: 0,
    info: 0,
    none: 0,
    insufficientHistory: 0,
    noDataForDate: 0,
  };

  for (const item of items) {
    if (item.status === 'INSUFFICIENT_HISTORY') {
      summary.insufficientHistory += 1;
      continue;
    }
    if (item.status === 'NO_DATA_FOR_DATE') {
      summary.noDataForDate += 1;
      continue;
    }
    if (item.highestFlagLevel === 'CRITICAL') summary.critical += 1;
    else if (item.highestFlagLevel === 'CAUTION') summary.caution += 1;
    else if (item.highestFlagLevel === 'INFO') summary.info += 1;
    else summary.none += 1;
  }

  return summary;
}

export function buildBriefItems(
  stocks: StockHistory[],
  briefDate: string,
): BriefItem[] {
  return orderBriefItems(stocks.map((s) => calculateStockBrief(s, briefDate)));
}
