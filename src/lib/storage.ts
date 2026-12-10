export type SavedTokenEntry = {
  mint: string;
  symbol: string;
  name: string;
  score: number;
  verdict: "SAFE" | "CAUTION" | "HIGH_RISK";
  liquidityUsd?: number | null;
  topWhalePct?: number | null;
  baselineScore?: number;
  baselineLiquidityUsd?: number | null;
  baselineTopWhalePct?: number | null;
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

function mergeWithBaseline(
  incoming: SavedTokenEntry,
  existing?: SavedTokenEntry
): SavedTokenEntry {
  const baseScore = existing?.baselineScore ?? existing?.score ?? incoming.score;
  const baseLiq =
    existing?.baselineLiquidityUsd !== undefined
      ? existing.baselineLiquidityUsd
      : existing?.liquidityUsd !== undefined
        ? existing.liquidityUsd
        : (incoming.liquidityUsd ?? null);
  const baseWhale =
    existing?.baselineTopWhalePct !== undefined
      ? existing.baselineTopWhalePct
      : existing?.topWhalePct !== undefined
        ? existing.topWhalePct
        : (incoming.topWhalePct ?? null);

  return {
    ...incoming,
    baselineScore: baseScore,
    baselineLiquidityUsd: baseLiq,
    baselineTopWhalePct: baseWhale,
  };
}

export function toggleWatchlistItem(entry: SavedTokenEntry): SavedTokenEntry[] {
  const list = safeRead(WATCHLIST_KEY);
  const existing = list.find((i) => i.mint === entry.mint);
  if (existing) {
    const next = list.filter((i) => i.mint !== entry.mint);
    safeWrite(WATCHLIST_KEY, next);
    return next;
  }
  const merged = mergeWithBaseline(entry);
  const next = [merged, ...list].slice(0, 12);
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
  const existing = list.find((i) => i.mint === entry.mint);
  const merged = mergeWithBaseline(entry, existing);
  const next = [merged, ...list.filter((i) => i.mint !== entry.mint)].slice(0, 8);
  safeWrite(RECENT_KEY, next);
  return next;
}

export function clearRecentScans(): SavedTokenEntry[] {
  safeWrite(RECENT_KEY, []);
  return [];
}
