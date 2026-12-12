"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { openJupiterSwapModal } from "@/lib/jupiterPlugin";
import {
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  RefreshCw,
  ExternalLink,
  Gauge,
} from "lucide-react";

type QuoteData = {
  mint: string;
  solAmount: number;
  inUsdValue: number | null;
  outTokens: number;
  outUsdValue: number | null;
  jupExecPriceUsd: number | null;
  cgMarketPriceUsd: number | null;
  solPriceUsd: number | null;
  priceGapPct: number | null;
  priceImpactPct: number | null;
  safeSize1PctUsd: number | null;
  safeSize3PctUsd: number | null;
  router: string;
  routeLabels: string[];
  sellable?: boolean;
  roundTripLossPct?: number | null;
  transferFeePct?: number | null;
  status: "CLEAN" | "WATCH" | "VETO";
  headline: string;
};

const SOL_PRESETS = [0.25, 1, 5, 10];
const USD_PRESETS = [100, 500, 2500, 10000];
const WSOL = "So11111111111111111111111111111111111111112";

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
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
  const [unitMode, setUnitMode] = useState<"SOL" | "USD">("SOL");
  const [solAmount, setSolAmount] = useState<number>(1);
  const [usdTarget, setUsdTarget] = useState<number | null>(null);
  const [customInput, setCustomInput] = useState<string>("1");
  const [data, setData] = useState<QuoteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingSwap, setOpeningSwap] = useState(false);

  const fetchQuote = useCallback(
    async (amt: number, targetUsdOverride?: number | null) => {
      if (mint === WSOL) return;
      const clamped = Math.max(0.01, Math.min(500, amt));
      setSolAmount(clamped);
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/quote?mint=${encodeURIComponent(mint)}&sol=${encodeURIComponent(
            String(clamped)
          )}`
        );
        const json = await res.json();
        if (!res.ok) {
          setData(null);
          setError(json.error || "Could not pull live Jupiter quote.");
        } else {
          const parsed = json as QuoteData;
          // If user picked a USD amount, refine SOL once we have live solPriceUsd
          if (
            typeof targetUsdOverride === "number" &&
            targetUsdOverride > 0 &&
            parsed.solPriceUsd &&
            parsed.solPriceUsd > 0
          ) {
            const exactSol = Number(
              Math.max(0.01, Math.min(500, targetUsdOverride / parsed.solPriceUsd)).toFixed(4)
            );
            if (Math.abs(exactSol - clamped) / clamped > 0.03) {
              const res2 = await fetch(
                `/api/quote?mint=${encodeURIComponent(mint)}&sol=${encodeURIComponent(
                  String(exactSol)
                )}`
              );
              if (res2.ok) {
                const refined = (await res2.json()) as QuoteData;
                setSolAmount(exactSol);
                setData(refined);
                return;
              }
            }
          }
          setData(parsed);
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
    setUnitMode("SOL");
    setSolAmount(1);
    setUsdTarget(null);
    setCustomInput("1");
    fetchQuote(1, null);
  }, [mint, fetchQuote]);

  if (mint === WSOL) return null;

  const fallbackSolPrice =
    data?.solPriceUsd && data.solPriceUsd > 0 ? data.solPriceUsd : 150;

  const selectSolPreset = (amt: number) => {
    setUnitMode("SOL");
    setUsdTarget(null);
    setCustomInput(String(amt));
    fetchQuote(amt, null);
  };

  const selectUsdPreset = (usd: number) => {
    setUnitMode("USD");
    setUsdTarget(usd);
    setCustomInput(String(usd));
    const estSol = Number((usd / fallbackSolPrice).toFixed(4));
    fetchQuote(estSol, usd);
  };

  const applyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(customInput);
    if (!Number.isFinite(n) || n <= 0) return;
    if (unitMode === "USD") {
      setUsdTarget(n);
      const estSol = Number((n / fallbackSolPrice).toFixed(4));
      fetchQuote(estSol, n);
    } else {
      setUsdTarget(null);
      fetchQuote(n, null);
    }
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
            cls: "bg-amber-500/15 text-amber-800 break-words [overflow-wrap:anywhere] overflow-hidden",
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
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Quote &amp; Safe Size Guard</span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-black/50">
            Jupiter route vs. CoinGecko price
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <div className="flex rounded-full bg-[#F5F2FF] p-0.5 text-[10px] font-extrabold">
            {(["SOL", "USD"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setUnitMode(m);
                  setCustomInput(
                    m === "USD"
                      ? String(usdTarget ?? Math.round(solAmount * fallbackSolPrice))
                      : String(solAmount)
                  );
                }}
                className={`rounded-full px-2.5 py-1 transition ${
                  unitMode === m
                    ? "bg-[#141416] text-white"
                    : "text-black/55 hover:text-[#141416]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => fetchQuote(solAmount, usdTarget)}
            title="Refresh live quote"
            className="inline-flex items-center rounded-full bg-[#F5F2FF] p-1.5 text-[#141416] transition hover:bg-[#EAE4FF] disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Size Presets (SOL or USD) + Custom Input */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {unitMode === "SOL"
          ? SOL_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => selectSolPreset(amt)}
                className={`rounded-full px-3 py-1 font-mono text-[11px] font-extrabold transition ${
                  usdTarget === null && solAmount === amt
                    ? "bg-[#141416] text-white"
                    : "bg-[#F5F2FF] text-black/60 hover:text-[#141416]"
                }`}
              >
                {amt} SOL
              </button>
            ))
          : USD_PRESETS.map((usd) => (
              <button
                key={usd}
                type="button"
                onClick={() => selectUsdPreset(usd)}
                className={`rounded-full px-3 py-1 font-mono text-[11px] font-extrabold transition ${
                  usdTarget === usd
                    ? "bg-[#141416] text-white"
                    : "bg-[#F5F2FF] text-black/60 hover:text-[#141416]"
                }`}
              >
                ${usd >= 1000 ? `${usd / 1000}K` : usd}
              </button>
            ))}

        <form onSubmit={applyCustom} className="ml-auto flex items-center gap-1">
          <input
            type="number"
            step={unitMode === "USD" ? "25" : "0.1"}
            min={unitMode === "USD" ? "5" : "0.01"}
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            aria-label={`Custom ${unitMode} amount`}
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
        <div className="rounded-2xl bg-amber-500/10 p-3 text-xs font-semibold text-amber-900 break-words [overflow-wrap:anywhere] overflow-hidden">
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

          {/* Safe Size Estimator (~1% and ~3% thresholds) */}
          {(data.safeSize1PctUsd !== null || data.safeSize3PctUsd !== null) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5F2FF]/80 px-3.5 py-2.5 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#4C3DC9]">
                <Gauge className="h-3.5 w-3.5" />
                Est. Safe Size
              </span>
              <div className="flex items-center gap-3 font-mono font-bold text-[#141416]">
                <span>
                  ~1% slip: <strong>{fmtUsd(data.safeSize1PctUsd)}</strong>
                </span>
                <span>
                  ~3% slip: <strong>{fmtUsd(data.safeSize3PctUsd)}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Round-Trip Honeypot & Token-2022 Tax Check */}
          {(data.sellable === false ||
            data.roundTripLossPct !== null && data.roundTripLossPct !== undefined ||
            (data.transferFeePct !== null && data.transferFeePct !== undefined)) && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-[11px] ${
                data.sellable === false ||
                (data.roundTripLossPct ?? 0) >= 12 ||
                (data.transferFeePct ?? 0) >= 5
                  ? "bg-rose-500/12 text-rose-800"
                  : (data.roundTripLossPct ?? 0) >= 4 || (data.transferFeePct ?? 0) >= 1
                    ? "bg-amber-500/12 text-amber-900 break-words [overflow-wrap:anywhere] overflow-hidden"
                    : "bg-emerald-500/10 text-emerald-800"
              }`}
            >
              <span className="font-extrabold">
                {data.sellable === false
                  ? "Honeypot Alert · Sell Route Failed"
                  : "Round-Trip Check · Sellable"}
              </span>
              <div className="flex flex-wrap items-center gap-2.5 font-mono font-bold">
                {data.roundTripLossPct !== null &&
                  data.roundTripLossPct !== undefined && (
                    <span>
                      RT Loss: <strong>{data.roundTripLossPct.toFixed(2)}%</strong>
                    </span>
                  )}
                {data.transferFeePct !== null &&
                  data.transferFeePct !== undefined && (
                    <span className="rounded-md bg-white/70 px-1.5 py-0.5 text-[10px]">
                      Tax: {data.transferFeePct.toFixed(2)}%
                    </span>
                  )}
              </div>
            </div>
          )}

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

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={openingSwap}
                onClick={async () => {
                  setOpeningSwap(true);
                  try {
                    await openJupiterSwapModal({
                      outputMint: mint,
                      solAmount: data.solAmount,
                    });
                  } catch {
                    window.open(
                      `https://jup.ag/swap/SOL-${encodeURIComponent(mint)}`,
                      "_blank",
                      "noopener,noreferrer"
                    );
                  } finally {
                    setOpeningSwap(false);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold transition disabled:opacity-60 ${
                  data.status === "VETO"
                    ? "bg-rose-500/12 text-rose-700 hover:bg-rose-500/20"
                    : "bg-[#141416] text-white hover:bg-black"
                }`}
              >
                <ArrowRightLeft className="h-3 w-3" />
                {openingSwap
                  ? "Loading..."
                  : data.status === "VETO"
                    ? "Swap Anyway"
                    : "Swap in Veto"}
              </button>
              <a
                href={`https://jup.ag/swap/SOL-${encodeURIComponent(mint)}`}
                target="_blank"
                rel="noreferrer"
                title="Open on jup.ag"
                className="inline-flex items-center rounded-full bg-[#F5F2FF] p-1.5 text-black/55 transition hover:bg-[#EAE4FF] hover:text-[#141416]"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </motion.div>
      ) : null}
    </section>
  );
}
