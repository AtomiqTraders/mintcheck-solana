"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  Loader2,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Trophy,
  Zap,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { VetoNavTabs } from "@/components/VetoNavTabs";
import { AnimatedNumber, ScrollProgressBar } from "@/components/MotionPrimitives";
import ScanLoader from "@/components/scanner/ScanLoader";
import type { TokenSearchResult } from "@/app/api/search/route";
import type { ComparePayload, CompareSide } from "@/app/api/compare/route";

type MatchPreset = {
  label: string;
  a: string;
  b: string;
};

const PRESETS: MatchPreset[] = [
  {
    label: "JUP vs BONK",
    a: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    b: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  },
  {
    label: "WIF vs PIPPIN",
    a: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    b: "Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump",
  },
  {
    label: "BONK vs POPCAT",
    a: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    b: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
  },
];

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  if (v >= 1) return `$${v.toFixed(2)}`;
  return `$${v.toFixed(0)}`;
}

function fmtPrice(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1) return `$${v.toFixed(3)}`;
  if (v >= 0.01) return `$${v.toFixed(4)}`;
  return `$${v.toPrecision(3)}`;
}

function verdictStyle(v: CompareSide["verdict"]) {
  if (v === "SAFE") {
    return {
      pill: "bg-emerald-500/15 text-emerald-700",
      label: "SAFE",
      icon: <ShieldCheck className="h-3 w-3" />,
    };
  }
  if (v === "CAUTION") {
    return {
      pill: "bg-amber-500/15 text-amber-800",
      label: "CAUTION",
      icon: <AlertTriangle className="h-3 w-3" />,
    };
  }
  return {
    pill: "bg-rose-500/15 text-rose-700",
    label: "HIGH RISK",
    icon: <ShieldAlert className="h-3 w-3" />,
  };
}

function TokenPicker({
  label,
  value,
  onChange,
  onPickMint,
  accent,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onPickMint: (mint: string) => void;
  accent: string;
}) {
  const [results, setResults] = useState<TokenSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const trimmed = value.trim();
  const isTicker =
    trimmed.length >= 2 &&
    trimmed.length < 30 &&
    !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed);

  useEffect(() => {
    if (!isTicker) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const json = (await res.json()) as { results?: TokenSearchResult[] };
        if (!cancelled) setResults((json.results || []).slice(0, 4));
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [trimmed, isTicker]);

  return (
    <div className="relative">
      <label className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-extrabold tracking-wide text-black/45 uppercase">
        <span className={`h-2 w-2 rounded-full ${accent}`} />
        {label}
      </label>
      <div className="flex items-center gap-2 rounded-2xl border border-black/10 bg-white px-3 py-2.5 shadow-2xs focus-within:border-[#AB9FF2]">
        <Search className="h-3.5 w-3.5 shrink-0 text-black/35" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ticker (JUP, BONK) or mint..."
          className="w-full bg-transparent text-xs font-semibold text-[#141416] placeholder-black/35 outline-none"
        />
        {searching && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#6B5CE7]" />}
      </div>

      {isTicker && results.length > 0 && (
        <div className="mt-1.5 divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-md">
          {results.map((r) => (
            <button
              key={r.mint}
              type="button"
              onClick={() => {
                setResults([]);
                onPickMint(r.mint);
              }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-[#F5F2FF]"
            >
              <div className="flex min-w-0 items-center gap-2">
                {r.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.imageUrl}
                    alt={r.symbol}
                    className="h-6 w-6 shrink-0 rounded-full bg-[#F5F2FF] object-cover"
                  />
                ) : (
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5F2FF] text-[9px] font-extrabold">
                    {r.symbol.slice(0, 3)}
                  </div>
                )}
                <span className="truncate font-extrabold text-[#141416]">
                  ${r.symbol}
                </span>
                <span className="truncate text-[10px] text-black/45">
                  {r.name}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-bold text-black/55">
                {fmtUsd(r.liquidityUsd)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BattleRow({
  label,
  leftDisplay,
  rightDisplay,
  leftRatio,
  rightRatio,
  winner,
  note,
}: {
  label: string;
  leftDisplay: string;
  rightDisplay: string;
  leftRatio: number;
  rightRatio: number;
  winner: "a" | "b" | "tie";
  note?: string;
}) {
  return (
    <div className="py-3 first:pt-1 last:pb-1">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span
          className={`font-mono font-extrabold ${
            winner === "a" ? "text-emerald-700" : "text-[#141416]"
          }`}
        >
          {leftDisplay}
        </span>
        <span className="text-center text-[10px] font-extrabold tracking-wide text-black/45 uppercase">
          {label}
        </span>
        <span
          className={`font-mono font-extrabold ${
            winner === "b" ? "text-emerald-700" : "text-[#141416]"
          }`}
        >
          {rightDisplay}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex h-2 justify-end overflow-hidden rounded-full bg-[#F5F2FF]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(6, Math.min(100, leftRatio))}%` }}
            transition={{ type: "spring", stiffness: 160, damping: 24 }}
            className={`h-full rounded-full ${
              winner === "a" ? "bg-emerald-500" : "bg-[#AB9FF2]"
            }`}
          />
        </div>
        <div className="flex h-2 justify-start overflow-hidden rounded-full bg-[#F5F2FF]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(6, Math.min(100, rightRatio))}%` }}
            transition={{ type: "spring", stiffness: 160, damping: 24 }}
            className={`h-full rounded-full ${
              winner === "b" ? "bg-emerald-500" : "bg-[#141416]/75"
            }`}
          />
        </div>
      </div>

      {note && (
        <p className="mt-1 text-center text-[10px] font-medium text-black/45">
          {note}
        </p>
      )}
    </div>
  );
}

export default function TokenCompare({
  initialA,
  initialB,
}: {
  initialA?: string;
  initialB?: string;
}) {
  const [mintA, setMintA] = useState(initialA || PRESETS[0].a);
  const [mintB, setMintB] = useState(initialB || PRESETS[0].b);
  const [data, setData] = useState<ComparePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const runCompare = useCallback(async (a: string, b: string) => {
    const ca = a.trim();
    const cb = b.trim();
    if (!ca || !cb) return;
    setMintA(ca);
    setMintB(cb);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/compare?a=${encodeURIComponent(ca)}&b=${encodeURIComponent(cb)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setData(null);
        setError(json.error || "Comparison failed.");
      } else {
        setData(json as ComparePayload);
        if (typeof window !== "undefined") {
          window.history.replaceState(
            {},
            "",
            `/compare?a=${encodeURIComponent(ca)}&b=${encodeURIComponent(cb)}`
          );
        }
      }
    } catch {
      setError("Network error comparing tokens.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runCompare(initialA || PRESETS[0].a, initialB || PRESETS[0].b);
  }, [initialA, initialB, runCompare]);

  const swapSides = () => {
    const nextA = mintB;
    const nextB = mintA;
    setMintA(nextA);
    setMintB(nextB);
    runCompare(nextA, nextB);
  };

  const copyShareLink = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  const maxLiq = Math.max(
    data?.a.liquidityUsd || 0,
    data?.b.liquidityUsd || 0,
    1
  );
  const maxSlip = Math.max(
    data?.a.slippage1kPct || 0,
    data?.b.slippage1kPct || 0,
    0.1
  );
  const maxWhale = Math.max(
    data?.a.topWhalePct || 0,
    data?.b.topWhalePct || 0,
    1
  );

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
            <Link
              href="/radar"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Radar
            </Link>
            <span className="rounded-full bg-white px-2 py-1 text-[#141416] shadow-xs sm:px-2.5 sm:px-2.5">
              VS
            </span>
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

        {/* Title */}
        <div className="mb-4 px-1">
          <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Scale className="h-3.5 w-3.5" />
            Head-to-Head Risk Audit
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.04em] text-[#141416] sm:text-3xl">
            Token Compare
          </h1>
          <p className="mt-1 text-xs font-medium text-black/55">
            Pit two Solana tokens side-by-side across liquidity, `$1K` swap
            impact, whale concentration, and authority keys.
          </p>
        </div>

        {/* Dual Picker Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runCompare(mintA, mintB);
          }}
          className="mb-3 rounded-[28px] border border-black/5 bg-white/85 p-4 shadow-xs"
        >
          <div className="space-y-3">
            <TokenPicker
              label="Token A"
              value={mintA}
              onChange={setMintA}
              onPickMint={(m) => {
                setMintA(m);
                runCompare(m, mintB);
              }}
              accent="bg-[#AB9FF2]"
            />

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={swapSides}
                title="Swap Token A and Token B"
                className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1 text-[10px] font-extrabold text-[#6B5CE7] transition hover:bg-[#EAE4FF]"
              >
                <ArrowLeftRight className="h-3 w-3" />
                Swap Sides
              </button>
            </div>

            <TokenPicker
              label="Token B"
              value={mintB}
              onChange={setMintB}
              onPickMint={(m) => {
                setMintB(m);
                runCompare(mintA, m);
              }}
              accent="bg-[#141416]"
            />

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={loading || !mintA.trim() || !mintB.trim()}
              className="w-full rounded-full bg-[#141416] py-2.5 text-xs font-extrabold text-white transition hover:bg-black disabled:opacity-40"
            >
              {loading ? "Auditing Both Tokens..." : "Compare Head-to-Head"}
            </motion.button>
          </div>
        </form>

        {/* Preset Matchup Pills */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5 px-1">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => runCompare(p.a, p.b)}
              className="rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-bold text-black/65 shadow-xs transition hover:bg-white hover:text-[#141416]"
            >
              {p.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-5 rounded-3xl bg-rose-500/10 p-4 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {loading && <ScanLoader />}

        {data && !loading && (
          <motion.main
            key={`${data.a.mint}-${data.b.mint}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 26 }}
            className="mb-8 space-y-4"
          >
            {/* Winner Callout Banner */}
            <section className="rounded-[28px] bg-[#141416] p-4 text-white shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-[#AB9FF2] text-[#141416]">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-mono text-[10px] font-bold tracking-wide text-[#AB9FF2] uppercase">
                      {data.winner === "tie"
                        ? "Even Matchup"
                        : `Safer Pick · $${data.winner === "a" ? data.a.symbol : data.b.symbol}`}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/85">
                      {data.winnerReason}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyShareLink}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/20"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copied ? "Copied" : "Share"}
                </button>
              </div>
            </section>

            {/* Side-by-Side Token Score Cards */}
            <section className="grid grid-cols-2 gap-3">
              {[
                { key: "a" as const, side: data.a },
                { key: "b" as const, side: data.b },
              ].map(({ key, side }) => {
                const st = verdictStyle(side.verdict);
                const isWinner = data.winner === key;
                return (
                  <div
                    key={side.mint}
                    className={`rounded-[28px] border bg-white p-4 shadow-xs ${
                      isWinner
                        ? "border-[#AB9FF2] ring-2 ring-[#AB9FF2]/25"
                        : "border-black/5"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {side.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={side.imageUrl}
                          alt={side.symbol}
                          className="h-9 w-9 shrink-0 rounded-2xl bg-[#F5F2FF] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#F5F2FF] text-[10px] font-extrabold">
                          {side.symbol.slice(0, 3)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[#141416]">
                          ${side.symbol}
                        </p>
                        <p className="truncate font-mono text-[10px] text-black/45">
                          {fmtPrice(side.priceUsd)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-1">
                      <span className="font-mono text-2xl font-extrabold text-[#141416]">
                        <AnimatedNumber value={side.score} />
                        <span className="text-xs font-bold text-black/35">/100</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[9px] font-extrabold ${st.pill}`}
                      >
                        {st.icon}
                        {st.label}
                      </span>
                    </div>

                    <p className="mt-1.5 font-mono text-[10px] text-black/50">
                      FDV {fmtUsd(side.fdvUsd)}
                    </p>

                    <div className="mt-3 flex gap-1.5">
                      <Link
                        href={`/check/${encodeURIComponent(side.mint)}`}
                        className="inline-flex flex-1 items-center justify-center gap-0.5 rounded-full bg-[#F5F2FF] py-1.5 text-[10px] font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
                      >
                        Audit
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                      <Link
                        href={`/blink/${encodeURIComponent(side.mint)}`}
                        className="inline-flex items-center justify-center gap-0.5 rounded-full bg-[#AB9FF2]/25 px-2 py-1.5 text-[10px] font-bold text-[#4C3DC9] transition hover:bg-[#AB9FF2]/45"
                        title="Open Solana Blink"
                      >
                        <Zap className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Metric-by-Metric Battle Bars */}
            <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
              <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-black/45 uppercase">
                <span className="text-[#6B5CE7]">${data.a.symbol}</span>
                <span>Head-to-Head Telemetry</span>
                <span className="text-[#141416]">${data.b.symbol}</span>
              </div>

              <div className="divide-y divide-black/5">
                <BattleRow
                  label="Veto Score"
                  leftDisplay={`${data.a.score}/100`}
                  rightDisplay={`${data.b.score}/100`}
                  leftRatio={data.a.score}
                  rightRatio={data.b.score}
                  winner={
                    data.a.score === data.b.score
                      ? "tie"
                      : data.a.score > data.b.score
                        ? "a"
                        : "b"
                  }
                />

                <BattleRow
                  label="DEX Liquidity"
                  leftDisplay={fmtUsd(data.a.liquidityUsd)}
                  rightDisplay={fmtUsd(data.b.liquidityUsd)}
                  leftRatio={((data.a.liquidityUsd || 0) / maxLiq) * 100}
                  rightRatio={((data.b.liquidityUsd || 0) / maxLiq) * 100}
                  winner={
                    (data.a.liquidityUsd || 0) === (data.b.liquidityUsd || 0)
                      ? "tie"
                      : (data.a.liquidityUsd || 0) > (data.b.liquidityUsd || 0)
                        ? "a"
                        : "b"
                  }
                />

                <BattleRow
                  label="Est. $1K Impact"
                  leftDisplay={
                    data.a.slippage1kPct !== null
                      ? `${data.a.slippage1kPct.toFixed(2)}%`
                      : "N/A"
                  }
                  rightDisplay={
                    data.b.slippage1kPct !== null
                      ? `${data.b.slippage1kPct.toFixed(2)}%`
                      : "N/A"
                  }
                  leftRatio={
                    data.a.slippage1kPct !== null
                      ? (data.a.slippage1kPct / maxSlip) * 100
                      : 0
                  }
                  rightRatio={
                    data.b.slippage1kPct !== null
                      ? (data.b.slippage1kPct / maxSlip) * 100
                      : 0
                  }
                  winner={
                    data.a.slippage1kPct === null || data.b.slippage1kPct === null
                      ? "tie"
                      : data.a.slippage1kPct === data.b.slippage1kPct
                        ? "tie"
                        : data.a.slippage1kPct < data.b.slippage1kPct
                          ? "a"
                          : "b"
                  }
                  note="Lower slippage is better (constant-product estimate)"
                />

                <BattleRow
                  label="Top Non-LP Whale"
                  leftDisplay={
                    data.a.topWhalePct !== null
                      ? `${data.a.topWhalePct.toFixed(1)}%`
                      : "N/A"
                  }
                  rightDisplay={
                    data.b.topWhalePct !== null
                      ? `${data.b.topWhalePct.toFixed(1)}%`
                      : "N/A"
                  }
                  leftRatio={
                    data.a.topWhalePct !== null
                      ? (data.a.topWhalePct / maxWhale) * 100
                      : 0
                  }
                  rightRatio={
                    data.b.topWhalePct !== null
                      ? (data.b.topWhalePct / maxWhale) * 100
                      : 0
                  }
                  winner={
                    data.a.topWhalePct === null || data.b.topWhalePct === null
                      ? "tie"
                      : Math.abs(data.a.topWhalePct - data.b.topWhalePct) < 0.2
                        ? "tie"
                        : data.a.topWhalePct < data.b.topWhalePct
                          ? "a"
                          : "b"
                  }
                  note="Lower single-wallet concentration is safer"
                />

                <BattleRow
                  label="24h Buy Pressure"
                  leftDisplay={
                    data.a.buyPressurePct !== null
                      ? `${data.a.buyPressurePct}% buys`
                      : "N/A"
                  }
                  rightDisplay={
                    data.b.buyPressurePct !== null
                      ? `${data.b.buyPressurePct}% buys`
                      : "N/A"
                  }
                  leftRatio={data.a.buyPressurePct ?? 50}
                  rightRatio={data.b.buyPressurePct ?? 50}
                  winner={
                    data.a.buyPressurePct === null || data.b.buyPressurePct === null
                      ? "tie"
                      : data.a.buyPressurePct === data.b.buyPressurePct
                        ? "tie"
                        : data.a.buyPressurePct > data.b.buyPressurePct
                          ? "a"
                          : "b"
                  }
                />

                <BattleRow
                  label="Mint & Freeze Keys"
                  leftDisplay={data.a.authoritiesClean ? "REVOKED" : "ACTIVE"}
                  rightDisplay={data.b.authoritiesClean ? "REVOKED" : "ACTIVE"}
                  leftRatio={data.a.authoritiesClean ? 100 : 25}
                  rightRatio={data.b.authoritiesClean ? 100 : 25}
                  winner={
                    data.a.authoritiesClean === data.b.authoritiesClean
                      ? "tie"
                      : data.a.authoritiesClean
                        ? "a"
                        : "b"
                  }
                />
              </div>
            </section>
          </motion.main>
        )}

        <footer className="mt-auto border-t border-black/5 pt-5 text-center text-xs font-medium text-black/55">
          Powered by{" "}
          <a
            href="https://www.coingecko.com/en/api?utm_source=veto&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-[#141416] underline decoration-[#AB9FF2] decoration-2 underline-offset-2"
          >
            Coingecko API
          </a>{" "}
          · Direct Solana Mainnet RPC
        </footer>
      </div>
    </div>
  );
}
