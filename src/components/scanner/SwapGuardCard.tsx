"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  RefreshCw,
  ExternalLink,
} from "lucide-react";

type QuoteData = {
  mint: string;
  solAmount: number;
  inUsdValue: number | null;
  outTokens: number;
  outUsdValue: number | null;
  jupExecPriceUsd: number | null;
  cgMarketPriceUsd: number | null;
  priceGapPct: number | null;
  priceImpactPct: number | null;
  router: string;
  routeLabels: string[];
  status: "CLEAN" | "WATCH" | "VETO";
  headline: string;
};

const PRESETS = [0.25, 1, 5, 10];
const WSOL = "So11111111111111111111111111111111111111112";

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000) return `$${(v / 1_000).toFixed(2)}K`;
  if (v >= 1) return `$${v.toFixed(2)}`;
  return `$${v.toFixed(4)}`;
}

function fmtPrice(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1) return `$${v.toFixed(4)}`;
  if (v >= 0.01) return `$${v.toFixed(5)}`;
  return `$${v.toPrecision(4)}`;
}

function fmtTokens(v: number): string {
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(2)}K`;
  if (v >= 1) return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return v.toFixed(5);
}

export default function SwapGuardCard({
  mint,
  symbol,
}: {
  mint: string;
  symbol: string;
}) {
  const [solAmount, setSolAmount] = useState<number>(1);
  const [customInput, setCustomInput] = useState<string>("1");
  const [data, setData] = useState<QuoteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuote = useCallback(
    async (amt: number) => {
      if (mint === WSOL) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/quote?mint=${encodeURIComponent(mint)}&sol=${encodeURIComponent(String(amt))}`
        );
        const json = await res.json();
        if (!res.ok) {
          setData(null);
          setError(json.error || "Could not pull live Jupiter quote.");
        } else {
          setData(json as QuoteData);
        }
      } catch {
        setData(null);
        setError("Network error contacting quote guard.");
      } finally {
        setLoading(false);
      }
    },
    [mint]
  );

  useEffect(() => {
    setSolAmount(1);
    setCustomInput("1");
    fetchQuote(1);
  }, [mint, fetchQuote]);

  if (mint === WSOL) return null;

  const selectPreset = (amt: number) => {
    setSolAmount(amt);
    setCustomInput(String(amt));
    fetchQuote(amt);
  };

  const applyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(customInput);
    if (!Number.isFinite(n) || n <= 0) return;
    setSolAmount(n);
    fetchQuote(n);
  };

  const badge =
    data?.status === "VETO"
      ? {
          cls: "bg-rose-500/15 text-rose-700",
          label: "VETO GAP",
          icon: <ShieldAlert className="h-3 w-3" />,
        }
      : data?.status === "WATCH"
        ? {
            cls: "bg-amber-500/15 text-amber-800",
            label: "SPREAD WATCH",
            icon: <AlertTriangle className="h-3 w-3" />,
          }
        : {
            cls: "bg-emerald-500/15 text-emerald-700",
            label: "CLEAN ROUTE",
            icon: <CheckCircle2 className="h-3 w-3" />,
          };

  return (
    <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Pre-Swap Quote Guard
          </div>
          <p className="mt-0.5 text-[11px] text-black/50">
            Live Jupiter v2 route vs. CoinGecko market price
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => fetchQuote(solAmount)}
          title="Refresh live quote"
          className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1.5 text-[11px] font-bold text-[#141416] transition hover:bg-[#EAE4FF] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Quote
        </button>
      </div>

      {/* SOL Size Selector */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {PRESETS.map((amt) => (
          <button
            key={amt}
            type="button"
            onClick={() => selectPreset(amt)}
            className={`rounded-full px-3 py-1 font-mono text-[11px] font-extrabold transition ${
              solAmount === amt
                ? "bg-[#141416] text-white"
                : "bg-[#F5F2FF] text-black/60 hover:text-[#141416]"
            }`}
          >
            {amt} SOL
          </button>
        ))}

        <form onSubmit={applyCustom} className="ml-auto flex items-center gap-1">
          <input
            type="number"
            step="0.1"
            min="0.01"
            max="500"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            aria-label="Custom SOL amount"
            className="w-16 rounded-full border border-black/10 bg-[#F8F7FC] px-2.5 py-1 text-center font-mono text-[11px] font-bold text-[#141416] outline-none focus:border-[#AB9FF2]"
          />
          <button
            type="submit"
            className="rounded-full bg-[#AB9FF2]/30 px-2.5 py-1 text-[10px] font-extrabold text-[#4C3DC9] hover:bg-[#AB9FF2]/50"
          >
            Sim
          </button>
        </form>
      </div>

      {loading ? (
        <div className="space-y-2 py-2">
          <div className="h-14 animate-pulse rounded-2xl bg-[#F5F2FF]" />
          <div className="h-10 animate-pulse rounded-2xl bg-[#F5F2FF]" />
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-amber-500/10 p-3 text-xs font-semibold text-amber-900">
          {error}
        </div>
      ) : data ? (
        <motion.div
          key={`${data.mint}-${data.solAmount}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          {/* Quote Headline & Receive Box */}
          <div className="rounded-2xl bg-[#F8F7FC] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold text-black/45 uppercase">
                  {data.solAmount} SOL ({fmtUsd(data.inUsdValue)}) Gets You
                </p>
                <p className="mt-0.5 font-mono text-lg font-extrabold text-[#141416]">
                  {fmtTokens(data.outTokens)}{" "}
                  <span className="text-xs text-[#6B5CE7]">${symbol}</span>
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-extrabold ${badge.cls}`}
              >
                {badge.icon}
                {badge.label}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-black/60">
              {data.headline}
            </p>
          </div>

          {/* Exec Price vs CoinGecko Market Price + Gap */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-black/5 bg-white p-3">
            <div>
              <p className="text-[9px] font-bold text-black/40 uppercase">
                Jupiter Exec
              </p>
              <p className="font-mono text-xs font-extrabold text-[#141416]">
                {fmtPrice(data.jupExecPriceUsd)}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-bold text-black/40 uppercase">
                CoinGecko Ref
              </p>
              <p className="font-mono text-xs font-extrabold text-[#141416]">
                {fmtPrice(data.cgMarketPriceUsd)}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-bold text-black/40 uppercase">
                Price Gap
              </p>
              <p
                className={`font-mono text-xs font-extrabold ${
                  data.priceGapPct === null
                    ? "text-black/50"
                    : data.priceGapPct >= 5
                      ? "text-rose-700"
                      : data.priceGapPct >= 1.5
                        ? "text-amber-700"
                        : "text-emerald-700"
                }`}
              >
                {data.priceGapPct !== null
                  ? `${data.priceGapPct >= 0 ? "+" : ""}${data.priceGapPct.toFixed(2)}%`
                  : data.priceImpactPct !== null
                    ? `${data.priceImpactPct.toFixed(2)}%`
                    : "N/A"}
              </p>
            </div>
          </div>

          {/* Router Legs + Direct Jupiter Handoff */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="rounded-md bg-[#F5F2FF] px-2 py-0.5 font-mono text-[10px] font-bold text-[#4C3DC9]">
                {data.router}
              </span>
              {data.routeLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-md bg-[#F8F7FC] px-2 py-0.5 text-[10px] font-semibold text-black/60"
                >
                  {lbl}
                </span>
              ))}
            </div>

            <a
              href={`https://jup.ag/swap/SOL-${encodeURIComponent(mint)}`}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-extrabold transition ${
                data.status === "VETO"
                  ? "bg-rose-500/12 text-rose-700 hover:bg-rose-500/20"
                  : "bg-[#141416] text-white hover:bg-black"
              }`}
            >
              {data.status === "VETO" ? "Swap Anyway" : "Swap on Jupiter"}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </motion.div>
      ) : null}
    </section>
  );
}
