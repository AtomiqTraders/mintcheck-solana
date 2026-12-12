import type { SavedTokenEntry } from "@/lib/storage";
import type { TrackedWalletEntry } from "@/lib/trackedWallets";

export type CloudUserState = {
  authenticated: boolean;
  dbConnected: boolean;
  watchlist: SavedTokenEntry[];
  trackedWallets: TrackedWalletEntry[];
};

export async function fetchCloudUserState(): Promise<CloudUserState | null> {
  try {
    const res = await fetch("/api/user-state", { cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json()) as Partial<CloudUserState>;
    if (!json.authenticated || !json.dbConnected) return null;
    return {
      authenticated: true,
      dbConnected: true,
      watchlist: Array.isArray(json.watchlist) ? json.watchlist : [],
      trackedWallets: Array.isArray(json.trackedWallets)
        ? json.trackedWallets
        : [],
    };
  } catch {
    return null;
  }
}

export async function pushCloudPatch(patch: {
  watchlist?: SavedTokenEntry[];
  trackedWallets?: TrackedWalletEntry[];
}): Promise<void> {
  try {
    await fetch("/api/user-state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  } catch {}
}
