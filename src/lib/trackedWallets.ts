export type TrackedWalletEntry = {
  address: string;
  label: string;
  netPnlUsd: number | null;
  winRatePct: number | null;
  tier: "SMART_MONEY" | "PROFITABLE" | "UNDERWATER" | "ACTIVE" | null;
  trackedAt: number;
  lastRefreshedAt?: number;
};

export type SmartMoneyActivityItem = {
  id: string;
  address: string;
  label: string;
  symbol: string;
  mint: string | null;
  pnlUsd: number | null;
  buys: number;
  sells: number;
  tier: TrackedWalletEntry["tier"];
  summary: string;
};

const STORAGE_KEY = "veto_tracked_wallets_v1";

export function getTrackedWallets(): TrackedWalletEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TrackedWalletEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveTrackedWallets(items: TrackedWalletEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {}
}

export function toggleTrackedWallet(entry: TrackedWalletEntry): TrackedWalletEntry[] {
  const list = getTrackedWallets();
  const exists = list.some((w) => w.address === entry.address);
  const next = exists
    ? list.filter((w) => w.address !== entry.address)
    : [entry, ...list.filter((w) => w.address !== entry.address)].slice(0, 12);
  saveTrackedWallets(next);
  return next;
}

export function removeTrackedWallet(address: string): TrackedWalletEntry[] {
  const next = getTrackedWallets().filter((w) => w.address !== address);
  saveTrackedWallets(next);
  return next;
}
