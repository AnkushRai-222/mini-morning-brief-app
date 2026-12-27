export type FlagLevel = 'CRITICAL' | 'CAUTION' | 'INFO';

export interface BriefFlag {
  code:
    | 'LARGE_MOVE'
    | 'NOTABLE_MOVE'
    | 'VOLUME_SPIKE'
    | 'NEW_20D_HIGH'
    | 'NEW_20D_LOW';
  label: string;
  level: FlagLevel;
}

export interface BriefFacts {
  close: number;
  previousClose: number;
  previousDate: string;
  dayChangePct: number;
  volume: number;
  avgVolume20d: number;
  volumeRatio: number | null;
  high20d: number;
  low20d: number;
}

export interface BriefItem {
  symbol: string;
  name: string;
  sector: string;
  status: 'OK' | 'INSUFFICIENT_HISTORY' | 'NO_DATA_FOR_DATE';
  facts: BriefFacts | null;
  flags: BriefFlag[];
  highestFlagLevel: FlagLevel | null;
  sentence: string;
  historyDays: number;
  requiredHistoryDays: number;
  lastTradedDate: string | null;
}

export interface SectorSummaryItem {
  sector: string;
  up: number;
  down: number;
  unchanged: number;
  other: number;
  total: number;
}

export interface BriefSummary {
  total: number;
  critical: number;
  caution: number;
  info: number;
  none: number;
  insufficientHistory: number;
  noDataForDate: number;
}

export interface BriefResponse {
  dataDate: string;
  earliestDate: string | null;
  latestDate: string | null;
  availableDates: string[];
  summary: BriefSummary;
  sectors: SectorSummaryItem[];
  items: BriefItem[];
}

export interface InstrumentListItem {
  symbol: string;
  name: string;
  sector: string;
  inWatchlist: boolean;
  tradingDays: number;
  latestDate: string | null;
  latestClose: number | null;
}

export interface WatchlistItem {
  symbol: string;
  name: string;
  sector: string;
  addedAt: string;
}
