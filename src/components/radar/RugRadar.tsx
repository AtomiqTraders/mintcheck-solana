"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Radio,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  ArrowUpRight,
  Clock,
  Sparkles,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { VetoNavTabs } from "@/components/VetoNavTabs";
import { ScrollProgressBar } from "@/components/MotionPrimitives";
import ScanLoader from "@/components/scanner/ScanLoader";
import type { RadarLaunch } from "@/app/api/radar/route";

type RadarMode = "new" | "gems";
type RadarFilter = "all" | "clean" | "risk";

type RadarPayload = {
  mode: RadarMode;
  sourceLabel?: string;
  updatedAt: string;
  rpcChecked: boolean;
  summary: {
    total: number;
    clean: number;
    watch: number;
    rugRisk: number;
  };
  launches: RadarLaunch[];
};

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

function fmtAge(iso: string | null): string {
  if (!iso) return "Active";
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 1) return "<1m ago";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function RugRadar() {
  const [mode, setMode] = useState<RadarMode>("new");
  const [data, setData] = useState<RadarPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<RadarFilter>("all");

  const loadFeed = useCallback(async (targetMode: RadarMode, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/radar?mode=${targetMode}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not load live Solana pools.");
      } else {
        setData(json as RadarPayload);
      }
    } catch {
      setError("Network error reaching Rug Radar.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setFilter("all");
    loadFeed(mode, false);
  }, [mode, loadFeed]);

  const items = (data?.launches || []).filter((l) => {
    if (filter === "clean") return l.verdict === "CLEAN";
    if (filter === "risk") return l.verdict !== "CLEAN";
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F5F2FF] text-[#141416]">
      <ScrollProgressBar />
      <div className="mx-auto flex min-h-screen max-w-xl flex-col px-4 py-5 sm:px-6">
        {/* Top Floating Nav */}
        <header className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-3xl sm:rounded-full border border-black/5 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur-md gap-2">
          <Link href="/" aria-label="Veto home">
            <VetoWordmark />
          </Link>
          <div className="flex items-center gap-0.5 rounded-full bg-[#F5F2FF] p-0.5 text-[10px] font-bold sm:p-1 sm:text-[11px]">
            <Link
              href="/app"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Token
            </Link>
            <span className="rounded-full bg-white px-2 py-1 text-[#141416] shadow-xs sm:px-2.5 sm:px-2.5">
              Radar
            </span>
            <Link
              href="/compare"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              VS
            </Link>
            <Link
              href="/wallet"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Wallet
            </Link>
            <Link
              href="/coins"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >Coins</Link>
            <Link
              href="/launch"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Launch
            </Link>
          </div>
        </header>

        {/* Header */}
        <div className="mb-4 flex items-end justify-between gap-3 px-1">
          <div>
            <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
              {mode === "gems" ? (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  CoinGecko Megafilter + RPC
                </>
              ) : (
                <>
                  <Radio className="h-3.5 w-3.5 animate-pulse" />
                  Live Solana New Pools
                </>
              )}
            </div>
            <h1 className="text-2xl font-extrabold tracking-[-0.04em] text-[#141416] sm:text-3xl">
              {mode === "gems" ? "Safe Gems" : "Rug Radar"}
            </h1>
            <p className="mt-1 text-xs font-medium text-black/55">
              {mode === "gems"
                ? "Trending Solana pools pre-filtered by GT 75+, verified socials & $25K+ liquidity, then audited on-chain."
                : "Brand-new Solana launches automatically screened on-chain for active mint/freeze keys and thin liquidity."}
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            disabled={refreshing || loading}
            onClick={() => loadFeed(mode, true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-[#141416] shadow-xs transition hover:bg-black hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </motion.button>
        </div>

        {/* Mode Switcher: Fresh Launches vs Safe Gems */}
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-3xl bg-white p-1.5 shadow-xs">
          <button
            type="button"
            onClick={() => setMode("new")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-extrabold transition ${
              mode === "new"
                ? "bg-[#141416] text-white shadow-xs"
                : "text-black/55 hover:text-[#141416]"
            }`}
          >
            <Radio className="h-3.5 w-3.5 text-[#AB9FF2]" />
            Fresh Launches
          </button>
          <button
            type="button"
            onClick={() => setMode("gems")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-extrabold transition ${
              mode === "gems"
                ? "bg-[#141416] text-white shadow-xs"
                : "text-black/55 hover:text-[#141416]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#AB9FF2]" />
            Safe Gems
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-3xl bg-rose-500/10 p-4 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {loading && <ScanLoader />}

        {data && !loading && (
          <div className="mb-8 space-y-4">
            {data.sourceLabel && (
              <p className="px-1 font-mono text-[10px] font-bold text-black/45">
                Feed: {data.sourceLabel}
              </p>
            )}

            {/* Quick Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-3xl border border-black/5 bg-white p-3.5 shadow-xs">
                <p className="text-[10px] font-bold text-black/40 uppercase">
                  Screened
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-[#141416]">
                  {data.summary.total}
                </p>
              </div>
              <div className="rounded-3xl border border-black/5 bg-white p-3.5 shadow-xs">
                <p className="text-[10px] font-bold text-black/40 uppercase">
                  Clean Keys
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-emerald-700">
                  {data.summary.clean}
                </p>
              </div>
              <div className="rounded-3xl border border-black/5 bg-white p-3.5 shadow-xs">
                <p className="text-[10px] font-bold text-black/40 uppercase">
                  Flagged
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-rose-700">
                  {data.summary.watch + data.summary.rugRisk}
                </p>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex rounded-full bg-white p-1 shadow-xs">
              {(
                [
                  { id: "all", label: `All (${data.summary.total})` },
                  { id: "clean", label: `Clean (${data.summary.clean})` },
                  {
                    id: "risk",
                    label: `Flagged (${data.summary.watch + data.summary.rugRisk})`,
                  },
                ] as Array<{ id: RadarFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`relative flex-1 rounded-full py-2 text-xs font-bold transition ${
                    filter === tab.id
                      ? "text-[#141416]"
                      : "text-black/45 hover:text-[#141416]"
                  }`}
                >
                  {filter === tab.id && (
                    <motion.span
                      layoutId="radar-filter"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#F5F2FF]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Launch Cards */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`${mode}-${filter}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-3"
              >
                {items.length === 0 ? (
                  <div className="rounded-3xl bg-white p-8 text-center text-xs font-semibold text-black/50 shadow-xs">
                    No pools in this filter right now — tap Refresh or switch tabs.
                  </div>
                ) : (
                  items.map((item, i) => {
                    const badge =
                      item.verdict === "CLEAN"
                        ? {
                            cls: "bg-emerald-500/15 text-emerald-700",
                            label: `CLEAN · ${item.score}`,
                            icon: <ShieldCheck className="h-3 w-3" />,
                          }
                        : item.verdict === "WATCH"
                          ? {
                              cls: "bg-amber-500/15 text-amber-800",
                              label: `WATCH · ${item.score}`,
                              icon: <AlertTriangle className="h-3 w-3" />,
                            }
                          : {
                              cls: "bg-rose-500/15 text-rose-700",
                              label: `RUG RISK · ${item.score}`,
                              icon: <ShieldAlert className="h-3 w-3" />,
                            };

                    return (
                      <motion.div
                        key={item.mint}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.25) }}
                      >
                        <Link
                          href={`/check/${encodeURIComponent(item.mint)}`}
                          className="group block rounded-[28px] border border-black/5 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              {item.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.imageUrl}
                                  alt={item.symbol}
                                  className="h-10 w-10 shrink-0 rounded-2xl bg-[#F5F2FF] object-cover"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F5F2FF] text-xs font-extrabold text-[#141416]">
                                  {item.symbol.slice(0, 3)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-extrabold text-[#141416] group-hover:text-[#6B5CE7]">
                                    ${item.symbol}
                                  </span>
                                  <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-semibold text-black/45">
                                    <Clock className="h-2.5 w-2.5" />
                                    {fmtAge(item.createdAt)}
                                  </span>
                                </div>
                                <p className="truncate text-[11px] font-medium text-black/50">
                                  {item.name} · {item.dexName}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 font-mono text-[10px] font-extrabold ${badge.cls}`}
                            >
                              {badge.icon}
                              {badge.label}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-[#F8F7FC] p-2.5">
                            <div>
                              <p className="text-[9px] font-bold text-black/40 uppercase">
                                Liquidity
                              </p>
                              <p className="font-mono text-xs font-extrabold">
                                {fmtUsd(item.liquidityUsd)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[9px] font-bold text-black/40 uppercase">
                                {mode === "gems" ? "24h Volume" : "1h Volume"}
                              </p>
                              <p className="font-mono text-xs font-extrabold">
                                {fmtUsd(
                                  mode === "gems" ? item.volume24hUsd : item.volume1hUsd
                                )}
                              </p>
                            </div>
                            <div>
                              <p className="text-[9px] font-bold text-black/40 uppercase">
                                1h B / S
                              </p>
                              <p className="font-mono text-xs font-extrabold">
                                <span className="text-emerald-700">{item.buys1h}</span>
                                <span className="text-black/30"> / </span>
                                <span className="text-rose-700">{item.sells1h}</span>
                              </p>
                            </div>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1">
                              {item.flags.length === 0 ? (
                                <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  Authorities revoked · Healthy pool
                                </span>
                              ) : (
                                item.flags.slice(0, 2).map((f) => (
                                  <span
                                    key={f}
                                    className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-700"
                                  >
                                    {f}
                                  </span>
                                ))
                              )}
                            </div>

                            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[#6B5CE7]">
                              Audit
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </Link>
                      </motion.div>
                    );
                  })
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        <footer className="mt-auto border-t border-black/5 pt-5 text-center text-xs font-medium text-black/55">
          Live pools &amp; Megafilter powered by{" "}
          <a
            href="https://www.coingecko.com/en/api?utm_source=veto&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-[#141416] underline decoration-[#AB9FF2] decoration-2 underline-offset-2"
          >
            Coingecko API
          </a>{" "}
          · Batched Solana RPC authority checks
        </footer>
      </div>
    </div>
  );
}
