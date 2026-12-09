"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Search,
  ExternalLink,
  Copy,
  Check,
  Flame,
  ChevronDown,
  ChevronUp,
  Share2,
  Loader2,
  Activity,
  Users,
  Lock,
  Unlock,
} from "lucide-react";
import type { MintCheckReport, TrendingTokenItem } from "@/lib/types";

const QUICK_TOKENS = [
  {
    symbol: "JUP",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  },
  {
    symbol: "BONK",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  },
  {
    symbol: "PIPPIN",
    mint: "Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump",
  },
  {
    symbol: "USDC",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  },
];

function fmtUsd(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(2)}`;
}

function fmtPrice(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1) return `$${val.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;
  if (val >= 0.0001) return `$${val.toFixed(6)}`;
  return `$${val.toExponential(3)}`;
}

function shortAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

export default function MintCheckApp({
  initialMint,
}: {
  initialMint?: string;
}) {
  const [inputMint, setInputMint] = useState(initialMint || "");
  const [report, setReport] = useState<MintCheckReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trending, setTrending] = useState<TrendingTokenItem[]>([]);
  const [loadingTrending, setLoadingTrending] = useState(true);
  const [showReceipts, setShowReceipts] = useState(false);
  const [copiedType, setCopiedType] = useState<"link" | "blink" | null>(null);

  const runCheck = useCallback(async (mintAddress: string) => {
    const clean = mintAddress.trim();
    if (!clean) return;
    setInputMint(clean);
    setLoading(true);
    setError(null);
    setShowReceipts(false);

    try {
      const res = await fetch(`/api/check?mint=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not analyze that token mint.");
      } else {
        setReport(data as MintCheckReport);
        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          url.searchParams.set("mint", clean);
          window.history.replaceState({}, "", url.toString());
        }
      }
    } catch {
      setError("Network error while contacting MintCheck API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialMint) {
      runCheck(initialMint);
    }
  }, [initialMint, runCheck]);

  useEffect(() => {
    let active = true;
    fetch("/api/trending")
      .then((r) => r.json())
      .then((d) => {
        if (active && Array.isArray(d.items)) {
          setTrending(d.items);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingTrending(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = async (kind: "link" | "blink") => {
    if (!report || typeof window === "undefined") return;
    const origin = window.location.origin;
    const text =
      kind === "link"
        ? `${origin}/?mint=${report.mint}`
        : `solana-action:${origin}/api/actions/check?mint=${report.mint}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {}
  };

  const verdictStyle =
    report?.verdict === "SAFE"
      ? {
          border: "border-emerald-500/40",
          bg: "bg-emerald-500/10",
          badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
          bar: "bg-emerald-400",
          icon: <ShieldCheck className="h-6 w-6 text-emerald-400" />,
          label: "SAFE",
        }
      : report?.verdict === "CAUTION"
        ? {
            border: "border-amber-500/40",
            bg: "bg-amber-500/10",
            badge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
            bar: "bg-amber-400",
            icon: <AlertTriangle className="h-6 w-6 text-amber-400" />,
            label: "CAUTION",
          }
        : {
            border: "border-rose-500/40",
            bg: "bg-rose-500/10",
            badge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
            bar: "bg-rose-500",
            icon: <ShieldAlert className="h-6 w-6 text-rose-400" />,
            label: "HIGH RISK",
          };

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const blinkInspectorUrl =
    report && origin
      ? `https://www.blinks.xyz/inspector?url=${encodeURIComponent(
          `${origin}/api/actions/check?mint=${report.mint}`
        )}`
      : null;

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-6 sm:px-6">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              MintCheck
            </h1>
            <p className="text-xs text-slate-400">
              Pre-swap Solana safety in 3 seconds
            </p>
          </div>
        </div>
        <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300">
          Solana + Blink Ready
        </span>
      </header>

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCheck(inputMint);
        }}
        className="mb-4"
      >
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={inputMint}
            onChange={(e) => setInputMint(e.target.value)}
            placeholder="Paste Solana token mint address..."
            className="w-full rounded-2xl border border-slate-700/80 bg-slate-900/90 py-3.5 pl-10 pr-24 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
          />
          <button
            type="submit"
            disabled={loading || !inputMint.trim()}
            className="absolute right-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Check"
            )}
          </button>
        </div>
      </form>

      {/* Quick Test Chips */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500">Quick test:</span>
        {QUICK_TOKENS.map((t) => (
          <button
            key={t.mint}
            type="button"
            onClick={() => runCheck(t.mint)}
            className="rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
          >
            {t.symbol}
          </button>
        ))}
      </div>

      {/* Error State */}
      {error && (
        <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="mb-6 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
            <span className="text-sm text-slate-300">
              Auditing Solana mint authorities, DEX liquidity, and top holders...
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400" />
          </div>
        </div>
      )}

      {/* Main Safety Report */}
      {report && !loading && (
        <main className="mb-8 space-y-4">
          {/* Verdict Hero Card */}
          <section
            className={`rounded-2xl border ${verdictStyle.border} ${verdictStyle.bg} p-5`}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {report.token.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={report.token.imageUrl}
                    alt={report.token.symbol}
                    className="h-12 w-12 rounded-full border border-slate-700 bg-slate-900 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-sm font-bold text-slate-300">
                    {report.token.symbol.slice(0, 3)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-white">
                      {report.token.name}
                    </h2>
                    <span className="text-xs font-semibold uppercase text-slate-400">
                      ${report.token.symbol}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-400">
                    {shortAddr(report.mint)} · {report.solana.program}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${verdictStyle.badge}`}
                >
                  {verdictStyle.icon}
                  {verdictStyle.label}
                </span>
                <span className="mt-1 text-xs font-semibold text-slate-300">
                  Score: {report.score}/100
                </span>
              </div>
            </div>

            {/* Score Bar */}
            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-950/60">
              <div
                className={`h-full rounded-full transition-all ${verdictStyle.bar}`}
                style={{ width: `${report.score}%` }}
              />
            </div>

            <p className="mb-1 text-sm font-semibold text-white">
              {report.headline}
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              {report.summary}
            </p>

            {/* Key Market Stats Grid */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-2.5">
                <p className="text-[11px] text-slate-400">Price</p>
                <p className="text-sm font-semibold text-white">
                  {fmtPrice(report.token.priceUsd)}
                </p>
                {report.token.priceChange24hPct !== null && (
                  <p
                    className={`text-[11px] ${
                      report.token.priceChange24hPct >= 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {report.token.priceChange24hPct >= 0 ? "+" : ""}
                    {report.token.priceChange24hPct.toFixed(2)}% (24h)
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-2.5">
                <p className="text-[11px] text-slate-400">Liquidity</p>
                <p className="text-sm font-semibold text-white">
                  {fmtUsd(report.token.totalReserveUsd)}
                </p>
                <p className="text-[11px] text-slate-500">Total DEX pools</p>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-2.5">
                <p className="text-[11px] text-slate-400">24h Volume</p>
                <p className="text-sm font-semibold text-white">
                  {fmtUsd(report.token.volume24hUsd)}
                </p>
                <p className="text-[11px] text-slate-500">Onchain swaps</p>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-2.5">
                <p className="text-[11px] text-slate-400">FDV</p>
                <p className="text-sm font-semibold text-white">
                  {fmtUsd(report.token.fdvUsd)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {report.holders.totalCount
                    ? `${report.holders.totalCount.toLocaleString()} holders`
                    : "Fully diluted"}
                </p>
              </div>
            </div>

            {/* Action / Share Bar */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopy("link")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40"
              >
                {copiedType === "link" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedType === "link" ? "Copied!" : "Copy Check Link"}
              </button>

              <button
                type="button"
                onClick={() => handleCopy("blink")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/25"
              >
                {copiedType === "blink" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                {copiedType === "blink" ? "Blink Copied!" : "Copy Solana Blink"}
              </button>

              {blinkInspectorUrl && (
                <a
                  href={blinkInspectorUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-cyan-300 transition hover:border-cyan-500/40"
                >
                  Test Blink
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}

              <a
                href={`https://www.geckoterminal.com/solana/tokens/${report.mint}?utm_source=mintcheck&utm_medium=referral`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/40"
              >
                GeckoTerminal
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </section>

          {/* Safety Checks Breakdown */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">
                Safety Breakdown
              </h3>
            </div>
            <div className="space-y-2.5">
              {report.checks.map((c) => {
                const badgeClass =
                  c.status === "pass"
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : c.status === "warn"
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      : c.status === "fail"
                        ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                        : "bg-slate-800 text-slate-300 border-slate-700";

                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        {c.id.includes("authority") ? (
                          c.status === "pass" ? (
                            <Lock className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5 text-rose-400" />
                          )
                        ) : null}
                        {c.label}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                      >
                        {c.value}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-400">
                      {c.explanation}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      Source: {c.source}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top Holders (CoinGecko Analyst Tier) */}
          {report.holders.list.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-sm font-semibold text-white">
                    Top Holders (LP vs. Whales)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">
                  Top 10 Non-LP: {report.holders.top10NonLpPct ?? 0}%
                </span>
              </div>
              <div className="space-y-2">
                {report.holders.list.slice(0, 8).map((h) => (
                  <div
                    key={`${h.rank}-${h.address}`}
                    className="flex items-center justify-between rounded-xl border border-slate-800/70 bg-slate-950/50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-[11px] text-slate-500">
                        #{h.rank}
                      </span>
                      <a
                        href={`https://solscan.io/account/${h.address}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-slate-300 hover:text-cyan-300"
                      >
                        {shortAddr(h.address)}
                      </a>
                      {h.isLiquidityOrBurn ? (
                        <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                          {h.label || "LP / Pool"}
                        </span>
                      ) : h.label ? (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {h.label}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-white">
                        {h.percentage.toFixed(2)}%
                      </span>
                      {h.valueUsd !== null && (
                        <span className="ml-2 text-[11px] text-slate-500">
                          {fmtUsd(h.valueUsd)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Verifiable Data Receipts */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/50">
            <button
              type="button"
              onClick={() => setShowReceipts((s) => !s)}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-medium text-slate-300"
            >
              <span>Verifiable Data Receipts ({report.citations.length} live sources)</span>
              {showReceipts ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {showReceipts && (
              <div className="space-y-2 border-t border-slate-800 px-4 py-3">
                {report.citations.map((cit) => (
                  <div
                    key={cit.label}
                    className="rounded-lg bg-slate-950/70 p-2.5 text-[11px]"
                  >
                    <p className="font-semibold text-slate-200">{cit.label}</p>
                    <p className="break-all font-mono text-slate-400">
                      {cit.endpoint}
                    </p>
                    <p className="text-slate-500">Fetched: {cit.fetchedAt}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      )}

      {/* Trending Solana Pools Strip */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">
              Trending on Solana — Tap to Check
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">24h live pools</span>
        </div>

        {loadingTrending ? (
          <div className="grid grid-cols-2 gap-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
        ) : trending.length === 0 ? (
          <p className="text-xs text-slate-500">
            Trending Solana pools are temporarily unavailable. Paste any mint above.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {trending.map((item) => (
              <button
                key={item.mint}
                type="button"
                onClick={() => runCheck(item.mint)}
                className="flex items-center justify-between rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3 text-left transition hover:border-emerald-500/40 hover:bg-slate-900"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.symbol}
                      className="h-9 w-9 shrink-0 rounded-full border border-slate-700 object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-300">
                      {item.symbol.slice(0, 3)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {item.symbol}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      Liq {fmtUsd(item.reserveUsd)}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-semibold text-slate-200">
                    {fmtPrice(item.priceUsd)}
                  </p>
                  {item.priceChange24hPct !== null && (
                    <p
                      className={`text-[11px] font-medium ${
                        item.priceChange24hPct >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      {item.priceChange24hPct >= 0 ? "+" : ""}
                      {item.priceChange24hPct.toFixed(1)}%
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Required CoinGecko & GeckoTerminal Attribution Footer */}
      <footer className="mt-auto border-t border-slate-800/80 pt-5 text-center text-xs text-slate-400">
        <p className="mb-1.5">
          Powered by{" "}
          <a
            href="https://www.coingecko.com/en/api?utm_source=mintcheck&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-emerald-400 hover:underline"
          >
            Coingecko API
          </a>{" "}
          · On-chain data provided by{" "}
          <a
            href="https://www.geckoterminal.com?utm_source=mintcheck&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-cyan-400 hover:underline"
          >
            GeckoTerminal
          </a>
        </p>
        <p className="text-[11px] text-slate-500">
          Direct SPL &amp; Token-2022 mint authority verification via Solana Mainnet RPC. Informational safety tool only — not financial advice.
        </p>
      </footer>
    </div>
  );
}
