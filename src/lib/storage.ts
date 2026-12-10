export type SavedTokenEntry = {
  mint: string;
  symbol: string;
  name: string;
  score: number;
  verdict: "SAFE" | "CAUTION" | "HIGH_RISK";
  savedAt: number;
};

const WATCHLIST_KEY = "veto_watchlist_v1";
const RECENT_KEY = "veto_recent_v1";

function safeRead(key: string): SavedTokenEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedTokenEntry[]) : [];
  } catch {
    return [];
  }
}

function safeWrite(key: string, items: SavedTokenEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {}
}

export function getWatchlist(): SavedTokenEntry[] {
  return safeRead(WATCHLIST_KEY);
}

export function getRecentScans(): SavedTokenEntry[] {
  return safeRead(RECENT_KEY);
}

export function toggleWatchlistItem(entry: SavedTokenEntry): SavedTokenEntry[] {
  const list = safeRead(WATCHLIST_KEY);
  const exists = list.some((i) => i.mint === entry.mint);
  const next = exists
    ? list.filter((i) => i.mint !== entry.mint)
    : [entry, ...list.filter((i) => i.mint !== entry.mint)].slice(0, 12);
  safeWrite(WATCHLIST_KEY, next);
  return next;
}

export function removeWatchlistItem(mint: string): SavedTokenEntry[] {
  const next = safeRead(WATCHLIST_KEY).filter((i) => i.mint !== mint);
  safeWrite(WATCHLIST_KEY, next);
  return next;
}

export function recordRecentScan(entry: SavedTokenEntry): SavedTokenEntry[] {
  const list = safeRead(RECENT_KEY);
  const next = [entry, ...list.filter((i) => i.mint !== entry.mint)].slice(0, 8);
  safeWrite(RECENT_KEY, next);
  return next;
}

export function clearRecentScans(): SavedTokenEntry[] {
  safeWrite(RECENT_KEY, []);
  return [];
}
