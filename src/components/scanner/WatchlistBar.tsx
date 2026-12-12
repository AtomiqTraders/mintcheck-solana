"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Star, History, X, Activity } from "lucide-react";
import { fetchCloudUserState, pushCloudPatch } from "@/lib/cloudSync";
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

function buildDiffSummary(item: SavedTokenEntry): {
  text: string;
  tone: "good" | "bad" | "neutral";
} | null {
  const baseScore = item.baselineScore ?? item.score;
  const scoreDiff = item.score - baseScore;

  const baseLiq = item.baselineLiquidityUsd;
  const curLiq = item.liquidityUsd;
  let liqPctDiff: number | null = null;
  if (
    typeof baseLiq === "number" &&
    baseLiq > 0 &&
    typeof curLiq === "number" &&
    curLiq >= 0
  ) {
    liqPctDiff = ((curLiq - baseLiq) / baseLiq) * 100;
  }

  const baseWhale = item.baselineTopWhalePct;
  const curWhale = item.topWhalePct;
  const whaleDiff =
    typeof baseWhale === "number" && typeof curWhale === "number"
      ? curWhale - baseWhale
      : null;

  const parts: string[] = [];
  let tone: "good" | "bad" | "neutral" = "neutral";

  if (scoreDiff !== 0) {
    parts.push(`Score ${scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}`);
    if (scoreDiff < 0) tone = "bad";
    else if (scoreDiff > 0) tone = "good";
  }

  if (liqPctDiff !== null && Math.abs(liqPctDiff) >= 10) {
    parts.push(
      `Liq ${liqPctDiff > 0 ? `+${liqPctDiff.toFixed(0)}%` : `${liqPctDiff.toFixed(0)}%`}`
    );
    if (liqPctDiff <= -15) tone = "bad";
    else if (liqPctDiff >= 15 && tone !== "bad") tone = "good";
  }

  if (whaleDiff !== null && Math.abs(whaleDiff) >= 2) {
    parts.push(
      `Whale ${whaleDiff > 0 ? `+${whaleDiff.toFixed(1)}%` : `${whaleDiff.toFixed(1)}%`}`
    );
    if (whaleDiff >= 2) tone = "bad";
  }

  if (parts.length === 0) return null;
  return { text: parts.join(" · "), tone };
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
    fetchCloudUserState().then((cloud) => {
      if (!cloud) return;
      if (cloud.watchlist.length > 0) {
        setWatchlist(cloud.watchlist);
        setTab("watch");
        try {
          window.localStorage.setItem("veto_watchlist_v1", JSON.stringify(cloud.watchlist));
        } catch {}
      }
    });
  }, []);

  useEffect(() => {
    if (!hydrated || !currentToken) return;
    const updated = recordRecentScan(currentToken);
    setRecent(updated);
    setWatchlist((prev) => {
      if (!prev.some((w) => w.mint === currentToken.mint)) return prev;
      const next = prev.map((w) =>
        w.mint === currentToken.mint
          ? {
              ...w,
              score: currentToken.score,
              verdict: currentToken.verdict,
              liquidityUsd: currentToken.liquidityUsd ?? w.liquidityUsd,
              topWhalePct: currentToken.topWhalePct ?? w.topWhalePct,
              baselineScore: w.baselineScore ?? w.score,
              baselineLiquidityUsd:
                w.baselineLiquidityUsd !== undefined
                  ? w.baselineLiquidityUsd
                  : (w.liquidityUsd ?? null),
              baselineTopWhalePct:
                w.baselineTopWhalePct !== undefined
                  ? w.baselineTopWhalePct
                  : (w.topWhalePct ?? null),
            }
          : w
      );
      return next;
    });
  }, [hydrated, currentToken]);

  if (!hydrated) return null;

  const isStarred = Boolean(
    currentToken && watchlist.some((item) => item.mint === currentToken.mint)
  );
  const items = tab === "watch" ? watchlist : recent;
  const activeDiff = currentToken
    ? buildDiffSummary(
        watchlist.find((w) => w.mint === currentToken.mint) ||
          recent.find((r) => r.mint === currentToken.mint) ||
          currentToken
      )
    : null;

  if (!currentToken && watchlist.length === 0 && recent.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 rounded-3xl border border-black/5 bg-white/85 p-3 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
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

        <div className="flex items-center gap-1.5">
          {currentToken && (
            <button
              type="button"
              onClick={() => {
                const next = toggleWatchlistItem(currentToken);
                setWatchlist(next);
                void pushCloudPatch({ watchlist: next });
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

      {/* Live Risk Diff Banner vs Prior Scan */}
      <AnimatePresence initial={false}>
      {currentToken && activeDiff && (
        <motion.div
          key="risk-diff"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className={`mt-2 flex items-center justify-between gap-2 rounded-2xl px-3 py-1.5 text-[11px] font-bold ${
            activeDiff.tone === "bad"
              ? "bg-rose-500/12 text-rose-800"
              : activeDiff.tone === "good"
                ? "bg-emerald-500/12 text-emerald-800"
                : "bg-[#F5F2FF] text-[#4C3DC9]"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 shrink-0" />
            Since your earlier ${currentToken.symbol} scan:
          </span>
          <span className="font-mono text-[10px] font-extrabold">
            {activeDiff.text}
          </span>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Horizontal Pill Strip */}
      {items.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <AnimatePresence mode="popLayout" initial={false}>
          {items.map((item) => {
            const diff = buildDiffSummary(item);
            return (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.88 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                key={`${tab}-${item.mint}`}
                className="inline-flex items-center gap-1 rounded-full border border-black/5 bg-[#F8F7FC] pl-2.5 pr-1.5 py-1 text-[11px] font-bold text-[#141416]"
              >
                <button
                  type="button"
                  onClick={() => onSelect(item.mint)}
                  className="inline-flex items-center gap-1.5 hover:text-[#6B5CE7]"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${dotColor(item.verdict)}`}
                  />
                  <span>${item.symbol}</span>
                  <span className="font-mono text-[10px] text-black/45">
                    {item.score}
                  </span>
                  {diff && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[9px] font-extrabold ${
                        diff.tone === "bad"
                          ? "bg-rose-500/15 text-rose-700"
                          : diff.tone === "good"
                            ? "bg-emerald-500/15 text-emerald-700"
                            : "bg-black/5 text-black/55"
                      }`}
                    >
                      {diff.text.split(" · ")[0]}
                    </span>
                  )}
                </button>
                {tab === "watch" && (
                  <button
                    type="button"
                    title="Remove from watchlist"
                    onClick={() => {
                    const next = removeWatchlistItem(item.mint);
                    setWatchlist(next);
                    void pushCloudPatch({ watchlist: next });
                  }}
                    className="rounded-full p-0.5 text-black/35 hover:bg-black/5 hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
