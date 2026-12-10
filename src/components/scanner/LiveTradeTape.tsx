"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  ExternalLink,
  RefreshCw,
  Flame,
  AlertTriangle,
  Wallet,
} from "lucide-react";
import type { LiveTrade } from "@/app/api/trades/route";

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

function fmtUsd(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  if (v >= 1) return `$${v.toFixed(0)}`;
  return `$${v.toFixed(2)}`;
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
  const [onlyWhales, setOnlyWhales] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetch(`/api/trades?mint=${encodeURIComponent(mint)}`);
        if (res.ok) {
          const json = (await res.json()) as TradesResponse;
          setData(json);
        }
      } catch {
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [mint]
  );

  useEffect(() => {
    setOnlyWhales(false);
    load(false);
  }, [load]);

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
    <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Activity className="h-3.5 w-3.5" />
            Live DEX Tape · ${symbol}
          </div>
          <p className="mt-0.5 text-[11px] text-black/50">
            Tap any trader wallet to X-Ray their holdings
          </p>
        </div>
        <button
          type="button"
          disabled={refreshing || loading}
          onClick={() => load(true)}
          className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1.5 text-[11px] font-bold text-[#141416] transition hover:bg-[#EAE4FF] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
          Live
        </button>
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

          {/* Trade Rows */}
          <div className="max-h-72 divide-y divide-black/5 overflow-y-auto pr-1">
            {trades.length === 0 ? (
              <p className="py-5 text-center text-xs font-medium text-black/45">
                No $1K+ whale swaps in the latest 40 trades.
              </p>
            ) : (
              trades.slice(0, 18).map((t, i) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.16, delay: Math.min(i * 0.02, 0.2) }}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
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
                      <Link
                        href={`/wallet?address=${encodeURIComponent(t.trader)}`}
                        title="Open in Wallet X-Ray"
                        className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-2 py-0.5 font-mono text-[10px] font-bold text-black/65 transition hover:bg-[#AB9FF2]/30 hover:text-[#141416]"
                      >
                        <Wallet className="h-2.5 w-2.5 text-[#6B5CE7]" />
                        {t.trader.slice(0, 4)}..{t.trader.slice(-3)}
                      </Link>
                    )}
                    <span className="w-6 text-right font-mono text-[10px] text-black/40">
                      {fmtAgo(t.timestamp)}
                    </span>
                    <a
                      href={`https://solscan.io/tx/${t.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      title="View on Solscan"
                      className="text-black/35 transition hover:text-[#141416]"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </>
      )}
    </section>
  );
}
