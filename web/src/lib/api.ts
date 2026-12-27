import { BriefResponse, InstrumentListItem, WatchlistItem } from './types';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'
).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(body.message)) {
        message = body.message.join(', ');
      } else if (typeof body.message === 'string') {
        message = body.message;
      }
    } catch {
      // Fall back to default message if response body is not JSON.
    }
    throw new ApiError(res.status, message);
  }

  return (await res.json()) as T;
}

export function fetchBrief(date?: string): Promise<BriefResponse> {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return request<BriefResponse>(`/brief${query}`);
}

export function fetchInstruments(): Promise<InstrumentListItem[]> {
  return request<InstrumentListItem[]>('/instruments');
}

export function addToWatchlist(symbol: string): Promise<WatchlistItem> {
  return request<WatchlistItem>('/watchlist', {
    method: 'POST',
    body: JSON.stringify({ symbol }),
  });
}

export function removeFromWatchlist(
  symbol: string,
): Promise<{ symbol: string; removed: true }> {
  return request<{ symbol: string; removed: true }>(
    `/watchlist/${encodeURIComponent(symbol)}`,
    { method: 'DELETE' },
  );
}
