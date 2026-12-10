"use client";

import { useEffect, useState } from "react";
import { Star, History, X } from "lucide-react";
import {
  clearRecentScans,
  getRecentScans,
  getWatchlist,
  recordRecentScan,
  removeWatchlistItem,
  toggleWatchlistItem,
  type SavedTokenEntry,
} from "@/lib/storage";

function dotColor(verdict: SavedTokenEntry["verdict"]): string {
  if (verdict === "SAFE") return "bg-emerald-500";
  if (verdict === "CAUTION") return "bg-amber-500";
  return "bg-rose-500";
}

export default function WatchlistBar({
  currentToken,
  onSelect,
}: {
  currentToken: SavedTokenEntry | null;
  onSelect: (mint: string) => void;
}) {
  const [watchlist, setWatchlist] = useState<SavedTokenEntry[]>([]);
  const [recent, setRecent] = useState<SavedTokenEntry[]>([]);
  const [tab, setTab] = useState<"watch" | "recent">("watch");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const w = getWatchlist();
    const r = getRecentScans();
    setWatchlist(w);
    setRecent(r);
    if (w.length === 0 && r.length > 0) setTab("recent");
    setHydrated(true);
  }, []);

  // Automatically log every freshly audited token into Recent Scans
  useEffect(() => {
    if (!hydrated || !currentToken) return;
    const updated = recordRecentScan(currentToken);
    setRecent(updated);
  }, [hydrated, currentToken]);

  if (!hydrated) return null;

  const isStarred = Boolean(
    currentToken && watchlist.some((item) => item.mint === currentToken.mint)
  );
  const items = tab === "watch" ? watchlist : recent;

  if (!currentToken && watchlist.length === 0 && recent.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 rounded-3xl border border-black/5 bg-white/85 p-3 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Watchlist vs Recent Tab Switcher */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab("watch")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
              tab === "watch"
                ? "bg-[#141416] text-white"
                : "bg-[#F5F2FF] text-black/55 hover:text-[#141416]"
            }`}
          >
            <Star className="h-3 w-3 text-[#AB9FF2]" />
            Saved ({watchlist.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("recent")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
              tab === "recent"
                ? "bg-[#141416] text-white"
                : "bg-[#F5F2FF] text-black/55 hover:text-[#141416]"
            }`}
          >
            <History className="h-3 w-3 text-[#AB9FF2]" />
            Recent ({recent.length})
          </button>
        </div>

        {/* 1-Tap Watch/Star Current Token or Clear Recent */}
        <div className="flex items-center gap-1.5">
          {currentToken && (
            <button
              type="button"
              onClick={() => {
                const next = toggleWatchlistItem(currentToken);
                setWatchlist(next);
                if (!isStarred) setTab("watch");
              }}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                isStarred
                  ? "bg-[#AB9FF2]/30 text-[#4C3DC9]"
                  : "bg-[#F5F2FF] text-[#141416] hover:bg-[#EAE4FF]"
              }`}
            >
              <Star
                className={`h-3 w-3 ${isStarred ? "fill-[#6B5CE7] text-[#6B5CE7]" : ""}`}
              />
              {isStarred ? `Saved $${currentToken.symbol}` : `Save $${currentToken.symbol}`}
            </button>
          )}
          {tab === "recent" && recent.length > 0 && (
            <button
              type="button"
              onClick={() => setRecent(clearRecentScans())}
              className="rounded-full px-2 py-1 text-[10px] font-bold text-black/40 hover:text-rose-600"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Pill Strip */}
      {items.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <div
              key={`${tab}-${item.mint}`}
              className="inline-flex items-center gap-1 rounded-full border border-black/5 bg-[#F8F7FC] pl-2.5 pr-1.5 py-1 text-[11px] font-bold text-[#141416]"
            >
              <button
                type="button"
                onClick={() => onSelect(item.mint)}
                className="inline-flex items-center gap-1.5 hover:text-[#6B5CE7]"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dotColor(item.verdict)}`} />
                <span>${item.symbol}</span>
                <span className="font-mono text-[10px] text-black/45">
                  {item.score}
                </span>
              </button>
              {tab === "watch" && (
                <button
                  type="button"
                  title="Remove from watchlist"
                  onClick={() => setWatchlist(removeWatchlistItem(item.mint))}
                  className="rounded-full p-0.5 text-black/35 hover:bg-black/5 hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
