"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  RefreshCw,
  Flame,
  AlertTriangle,
  Wallet,
  ChevronDown,
  Copy,
  Check,
  ArrowUpRight,
  Pause,
  Play,
  Coins,
} from "lucide-react";
import type { LiveTrade } from "@/app/api/trades/route";
import type { TraderHoldingSnapshot } from "@/app/api/trades/holding/route";
import { Bookmark } from "lucide-react";
import { getTrackedWallets, toggleTrackedWallet, type TrackedWalletEntry } from "@/lib/trackedWallets";

type TradesResponse = {
  updatedAt: string;
  summary: {
    totalTrades: number;
    buyVolumeUsd: number;
    sellVolumeUsd: number;
    whaleCount: number;
    anomalousCount: number;
    uniqueTraders: number;
    roundTripWallets: number;
  };
  trades: LiveTrade[];
};

const REFRESH_MS = 10_000;

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  if (v >= 1) return `$${v.toFixed(0)}`;
  if (v > 0) return `$${v.toFixed(2)}`;
  return "$0";
}

function fmtAmt(v: number): string {
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  if (v >= 1) return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (v > 0) return v.toFixed(4);
  return "0";
}

function fmtAgo(iso: string): string {
  if (!iso) return "";
  const secs = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h`;
}

export default function LiveTradeTape({
  mint,
  symbol,
}: {
  mint: string;
  symbol: string;
}) {
  const [data, setData] = useState<TradesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [onlyWhales, setOnlyWhales] = useState(false);
  const [tick, setTick] = useState(0);

  // In-app trader holding inspector state
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [holdingCache, setHoldingCache] = useState<
    Record<string, TraderHoldingSnapshot>
  >({});
  const [holdingLoading, setHoldingLoading] = useState<string | null>(null);
  const [holdingError, setHoldingError] = useState<string | null>(null);
  const [copiedSig, setCopiedSig] = useState<string | null>(null);
  const [trackedWallets, setTrackedWallets] = useState<TrackedWalletEntry[]>(() => getTrackedWallets());

  const inflightRef = useRef(false);

  const load = useCallback(
    async (mode: "initial" | "manual" | "silent" = "initial") => {
      if (inflightRef.current) return;
      inflightRef.current = true;
      if (mode === "initial") setLoading(true);
      if (mode === "manual") setRefreshing(true);

      try {
        const res = await fetch(`/api/trades?mint=${encodeURIComponent(mint)}`);
        if (res.ok) {
          const json = (await res.json()) as TradesResponse;
          setData(json);
        }
      } catch {
      } finally {
        inflightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [mint]
  );

  useEffect(() => {
    setOnlyWhales(false);
    setSelectedTradeId(null);
    setHoldingCache({});
    setHoldingError(null);
    load("initial");
  }, [load]);

  // Auto-refresh every 10s while visible and enabled
  useEffect(() => {
    if (!autoRefresh) return;
    const poll = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      load("silent");
    }, REFRESH_MS);
    return () => clearInterval(poll);
  }, [autoRefresh, load]);

  // Keep relative timestamps fresh every 5s
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 5000);
    return () => clearInterval(timer);
  }, []);

  const inspectTrader = async (trade: LiveTrade) => {
    if (selectedTradeId === trade.id) {
      setSelectedTradeId(null);
      return;
    }

    setSelectedTradeId(trade.id);
    setHoldingError(null);

    if (!trade.trader || holdingCache[trade.trader]) return;

    setHoldingLoading(trade.trader);
    try {
      const res = await fetch(
        `/api/trades/holding?wallet=${encodeURIComponent(trade.trader)}&mint=${encodeURIComponent(mint)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setHoldingError(json.error || "Could not load live wallet holdings.");
      } else {
        setHoldingCache((prev) => ({
          ...prev,
          [trade.trader]: json as TraderHoldingSnapshot,
        }));
      }
    } catch {
      setHoldingError("Network error fetching trader holdings.");
    } finally {
      setHoldingLoading(null);
    }
  };

  const copySig = async (sig: string) => {
    try {
      await navigator.clipboard.writeText(sig);
      setCopiedSig(sig);
      setTimeout(() => setCopiedSig(null), 1500);
    } catch {}
  };

  const trades = (data?.trades || []).filter((t) =>
    onlyWhales ? t.isWhale : true
  );
  const totalVol =
    (data?.summary.buyVolumeUsd || 0) + (data?.summary.sellVolumeUsd || 0);
  const buyPct =
    totalVol > 0
      ? Math.round(((data?.summary.buyVolumeUsd || 0) / totalVol) * 100)
      : 50;

  return (
    <section
      data-tick={tick}
      className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Activity className="h-3.5 w-3.5" />
            Live DEX Tape · ${symbol}
          </div>
          <p className="mt-0.5 text-[11px] text-black/50">
            Tap any trade to inspect the trader&apos;s live holdings inside Veto
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition ${
              autoRefresh
                ? "bg-emerald-500/12 text-emerald-700"
                : "bg-[#F5F2FF] text-black/50"
            }`}
          >
            {autoRefresh ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Auto · 10s
                <Pause className="h-2.5 w-2.5 opacity-60" />
              </>
            ) : (
              <>
                <Play className="h-2.5 w-2.5" />
                Paused
              </>
            )}
          </button>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => load("manual")}
            title="Refresh tape now"
            className="inline-flex items-center justify-center rounded-full bg-[#F5F2FF] p-1.5 text-[#141416] transition hover:bg-[#EAE4FF] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 py-4">
          <div className="h-10 animate-pulse rounded-2xl bg-[#F5F2FF]" />
          <div className="h-10 animate-pulse rounded-2xl bg-[#F5F2FF]" />
          <div className="h-10 animate-pulse rounded-2xl bg-[#F5F2FF]" />
        </div>
      ) : !data || data.trades.length === 0 ? (
        <p className="py-5 text-center text-xs font-medium text-black/45">
          No recent DEX swaps indexed for this pool yet.
        </p>
      ) : (
        <>
          {/* Live Buy vs Sell Volume Bar */}
          <div className="mb-3 rounded-2xl bg-[#F8F7FC] p-3">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] font-bold">
              <span className="text-emerald-700">
                Buys {fmtUsd(data.summary.buyVolumeUsd)} ({buyPct}%)
              </span>
              <span className="text-rose-700">
                Sells {fmtUsd(data.summary.sellVolumeUsd)} ({100 - buyPct}%)
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-rose-400/40">
              <div
                style={{ width: `${buyPct}%` }}
                className="h-full bg-emerald-500 transition-all duration-500"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              <span className="rounded-full bg-white px-2.5 py-0.5 text-black/65">
                {data.summary.uniqueTraders} wallets
              </span>
              {data.summary.whaleCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#AB9FF2]/25 px-2.5 py-0.5 text-[#4C3DC9]">
                  <Flame className="h-3 w-3" />
                  {data.summary.whaleCount} whale swap
                  {data.summary.whaleCount > 1 ? "s" : ""} ($1K+)
                </span>
              )}
              {(data.summary.roundTripWallets >= 3 ||
                data.summary.anomalousCount > 0) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  {data.summary.roundTripWallets} rapid flip
                  {data.summary.roundTripWallets === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </div>

          {/* All vs Whales Filter */}
          <div className="mb-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyWhales(false)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                !onlyWhales
                  ? "bg-[#141416] text-white"
                  : "bg-[#F5F2FF] text-black/55 hover:text-[#141416]"
              }`}
            >
              All ({data.trades.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyWhales(true)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                onlyWhales
                  ? "bg-[#141416] text-white"
                  : "bg-[#F5F2FF] text-black/55 hover:text-[#141416]"
              }`}
            >
              Whales $1K+ ({data.summary.whaleCount})
            </button>
          </div>

          {/* Trade Rows with Inline In-App Holding Drawer */}
          <div className="max-h-96 divide-y divide-black/5 overflow-y-auto pr-1">
            {trades.length === 0 ? (
              <p className="py-5 text-center text-xs font-medium text-black/45">
                No $1K+ whale swaps in the latest 40 trades.
              </p>
            ) : (
              trades.slice(0, 18).map((t) => {
                const isOpen = selectedTradeId === t.id;
                const snap = t.trader ? holdingCache[t.trader] : undefined;
                const isLoadingSnap = Boolean(
                  isOpen && t.trader && holdingLoading === t.trader && !snap
                );

                return (
                  <div key={t.id} className="py-1">
                    <button
                      type="button"
                      onClick={() => inspectTrader(t)}
                      className={`flex w-full items-center justify-between gap-2 rounded-2xl px-2 py-2 text-left text-xs transition ${
                        isOpen ? "bg-[#F5F2FF]" : "hover:bg-[#F8F7FC]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                            t.kind === "buy"
                              ? "bg-emerald-500/15 text-emerald-700"
                              : "bg-rose-500/15 text-rose-700"
                          }`}
                        >
                          {t.kind}
                        </span>
                        <span className="font-mono font-extrabold text-[#141416]">
                          {fmtUsd(t.volumeUsd)}
                        </span>
                        {t.isWhale && (
                          <span className="rounded-md bg-[#AB9FF2]/25 px-1.5 py-0.5 text-[9px] font-extrabold text-[#4C3DC9] uppercase">
                            Whale
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {t.trader && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-black/65 shadow-2xs">
                            <Wallet className="h-2.5 w-2.5 text-[#6B5CE7]" />
                            {t.trader.slice(0, 4)}..{t.trader.slice(-3)}
                          </span>
                        )}
                        <span className="w-6 text-right font-mono text-[10px] text-black/40">
                          {fmtAgo(t.timestamp)}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-black/40 transition-transform ${
                            isOpen ? "rotate-180 text-[#6B5CE7]" : ""
                          }`}
                        />
                      </div>
                    </button>

                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div className="mx-1 mt-1.5 mb-2 rounded-2xl border border-black/5 bg-[#F8F7FC] p-3.5 text-xs">
                            {isLoadingSnap ? (
                              <div className="space-y-2">
                                <div className="h-4 w-40 animate-pulse rounded bg-black/5" />
                                <div className="h-12 animate-pulse rounded-xl bg-black/5" />
                              </div>
                            ) : holdingError && !snap ? (
                              <p className="text-[11px] font-semibold text-rose-700">
                                {holdingError}
                              </p>
                            ) : snap ? (
                              <div className="space-y-3">
                                {/* Current Token Holding Status */}
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-[10px] font-bold text-black/45 uppercase">
                                      Trader&apos;s ${symbol} Bag Now
                                    </p>
                                    <p className="mt-0.5 font-mono text-sm font-extrabold text-[#141416]">
                                      {fmtAmt(snap.currentToken.balance)} ${symbol}
                                      {snap.currentToken.valueUsd !== null && (
                                        <span className="ml-1.5 text-xs font-bold text-black/55">
                                          ({fmtUsd(snap.currentToken.valueUsd)})
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold ${
                                      snap.currentToken.status === "STILL_HOLDING"
                                        ? "bg-emerald-500/15 text-emerald-700"
                                        : "bg-black/8 text-black/55"
                                    }`}
                                  >
                                    {snap.currentToken.status === "STILL_HOLDING"
                                      ? snap.currentToken.supplyPct !== null &&
                                        snap.currentToken.supplyPct >= 0.01
                                        ? `Holds ${snap.currentToken.supplyPct.toFixed(2)}%`
                                        : "Still Holding"
                                      : "Sold Out"}
                                  </span>
                                </div>

                                {/* Trader Smart-Money PnL Strip (CoinGecko Wallet PnL) */}
                                {snap.traderPnl && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-2">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                                          snap.traderPnl.tier === "SMART_MONEY"
                                            ? "bg-[#AB9FF2]/25 text-[#4C3DC9]"
                                            : snap.traderPnl.tier === "PROFITABLE"
                                              ? "bg-emerald-500/15 text-emerald-700"
                                              : "bg-rose-500/15 text-rose-700"
                                        }`}
                                      >
                                        {snap.traderPnl.tier === "SMART_MONEY"
                                          ? "Smart Money"
                                          : snap.traderPnl.tier === "PROFITABLE"
                                            ? "Profitable"
                                            : "Underwater"}
                                      </span>
                                      <span
                                        className={`font-mono text-[11px] font-extrabold ${
                                          snap.traderPnl.netPnlUsd >= 0
                                            ? "text-emerald-700"
                                            : "text-rose-700"
                                        }`}
                                      >
                                        {snap.traderPnl.netPnlUsd >= 0 ? "+" : "-"}
                                        {fmtUsd(Math.abs(snap.traderPnl.netPnlUsd))} PnL
                                      </span>
                                    </div>
                                    <span className="font-mono text-[10px] font-bold text-black/50">
                                      {snap.traderPnl.winRatePct !== null
                                        ? `${snap.traderPnl.winRatePct}% WR`
                                        : `${snap.traderPnl.tokensTraded} traded`}
                                      {snap.traderPnl.tokenPnlUsd !== null && (
                                        <>
                                          {" · "}
                                          <span
                                            className={
                                              snap.traderPnl.tokenPnlUsd >= 0
                                                ? "text-emerald-700"
                                                : "text-rose-700"
                                            }
                                          >
                                            {snap.traderPnl.tokenPnlUsd >= 0 ? "+" : "-"}
                                            {fmtUsd(Math.abs(snap.traderPnl.tokenPnlUsd))} on ${symbol}
                                          </span>
                                        </>
                                      )}
                                    </span>
                                  </div>
                                )}

                                {/* Wallet Quick Stats */}
                                <div className="grid grid-cols-2 gap-2 rounded-xl bg-white p-2.5">
                                  <div>
                                    <p className="text-[9px] font-bold text-black/40 uppercase">
                                      SOL Balance
                                    </p>
                                    <p className="font-mono text-[11px] font-extrabold text-[#141416]">
                                      {snap.solBalance.toFixed(2)} SOL{" "}
                                      {snap.solValueUsd !== null && (
                                        <span className="font-semibold text-black/45">
                                          ({fmtUsd(snap.solValueUsd)})
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[9px] font-bold text-black/40 uppercase">
                                      Portfolio Footprint
                                    </p>
                                    <p className="font-mono text-[11px] font-extrabold text-[#141416]">
                                      {snap.totalTokensHeld} tokens
                                      {snap.isLowSol && (
                                        <span className="ml-1 rounded bg-amber-500/15 px-1 py-0.5 text-[9px] text-amber-800">
                                          Low SOL
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </div>

                                {/* Other Top Holdings Inside Veto */}
                                {snap.otherHoldings.length > 0 && (
                                  <div>
                                    <p className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-black/45 uppercase">
                                      <Coins className="h-3 w-3 text-[#6B5CE7]" />
                                      Other Top Holdings
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {snap.otherHoldings.map((oh) => (
                                        <Link
                                          key={oh.mint}
                                          href={`/check/${encodeURIComponent(oh.mint)}`}
                                          className="inline-flex items-center gap-1 rounded-full border border-black/5 bg-white px-2.5 py-1 text-[10px] font-bold text-[#141416] transition hover:border-[#AB9FF2] hover:text-[#6B5CE7]"
                                        >
                                          <span>${oh.symbol}</span>
                                          <span className="font-mono text-black/50">
                                            {fmtUsd(oh.valueUsd)}
                                          </span>
                                        </Link>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Footer Actions: Copy Tx + Open Full Wallet X-Ray inside Veto */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => copySig(t.txHash)}
                                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-mono text-[10px] font-bold text-black/60 hover:text-[#141416]"
                                  >
                                    {copiedSig === t.txHash ? (
                                      <Check className="h-3 w-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    {copiedSig === t.txHash
                                      ? "Tx Copied"
                                      : `Tx ${t.txHash.slice(0, 6)}..`}
                                  </button>

                                  {t.trader && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTrackedWallets(
                                            toggleTrackedWallet({
                                              address: t.trader,
                                              label: `${t.trader.slice(0, 4)}..${t.trader.slice(-3)}`,
                                              netPnlUsd: snap.traderPnl?.netPnlUsd ?? null,
                                              winRatePct: snap.traderPnl?.winRatePct ?? null,
                                              tier: snap.traderPnl?.tier ?? null,
                                              trackedAt: Date.now(),
                                            })
                                          )
                                        }
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                                          trackedWallets.some((w) => w.address === t.trader)
                                            ? "bg-[#AB9FF2]/30 text-[#4C3DC9]"
                                            : "bg-white text-black/65 hover:text-[#141416]"
                                        }`}
                                      >
                                        <Bookmark className="h-3 w-3" />
                                        {trackedWallets.some((w) => w.address === t.trader)
                                          ? "Tracked"
                                          : "Track"}
                                      </button>
                                    )}
                                    <Link
                                      href={`/wallet?address=${encodeURIComponent(t.trader)}`}
                                    className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3 py-1 text-[10px] font-bold text-white transition hover:bg-black"
                                  >
                                    Full Wallet X-Ray
                                    <ArrowUpRight className="h-3 w-3 text-[#AB9FF2]" />
                                  </Link>
                                </div>
                              </div>
                            ) : (
                              <p className="text-[11px] text-black/50">
                                Wallet address unavailable for this swap.
                              </p>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </section>
  );
}
