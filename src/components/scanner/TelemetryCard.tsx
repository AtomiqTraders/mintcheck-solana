"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import type { MintCheckReport } from "@/lib/types";

const TRADE_SIZES = [100, 500, 2500, 10000];

export default function TelemetryCard({ report }: { report: MintCheckReport }) {
  const [tradeUsd, setTradeUsd] = useState(500);

  const buys = report.topPool?.buys24h ?? 0;
  const sells = report.topPool?.sells24h ?? 0;
  const totalTx = buys + sells;
  const buyPct = totalTx > 0 ? Math.round((buys / totalTx) * 100) : 50;
  const sellPct = totalTx > 0 ? 100 - buyPct : 50;

  const lpPct = Number(
    report.holders.list
      .filter((h) => h.isLiquidityOrBurn)
      .reduce((acc, h) => acc + h.percentage, 0)
      .toFixed(1)
  );
  const whalePct = report.holders.top10NonLpPct ?? 0;
  const cappedLp = Math.min(lpPct, 100);
  const cappedWhale = Math.min(whalePct, Math.max(0, 100 - cappedLp));
  const restPct = Math.max(0, Number((100 - cappedLp - cappedWhale).toFixed(1)));

  // Rough constant-product AMM price impact estimate against primary pool depth
  const poolDepth =
    report.topPool?.reserveUsd ?? report.token.totalReserveUsd ?? 0;
  const impactPct =
    poolDepth > 0 ? (tradeUsd / (poolDepth / 2 + tradeUsd)) * 100 : null;

  const impactTone =
    impactPct === null
      ? "text-black/50"
      : impactPct < 1
        ? "text-emerald-700"
        : impactPct < 4
          ? "text-amber-700"
          : "text-rose-700";

  return (
    <section className="space-y-4 rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
      {/* 24h Buy vs Sell Tug-of-War */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
          <span className="text-[#141416]">24h Pool Flow</span>
          <span className="font-mono text-[11px] text-black/50">
            {totalTx > 0
              ? `${buys.toLocaleString()} buys · ${sells.toLocaleString()} sells`
              : "No 24h trades"}
          </span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F5F2FF]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${buyPct}%` }}
            transition={{ duration: 0.6 }}
            className="bg-emerald-500"
          />
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${sellPct}%` }}
            transition={{ duration: 0.6 }}
            className="bg-rose-400"
          />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[10px] font-semibold">
          <span className="text-emerald-700">{buyPct}% Buy</span>
          <span className="text-rose-700">{sellPct}% Sell</span>
        </div>
      </div>

      {/* LP vs Non-LP Whale Split */}
      {report.holders.list.length > 0 && (
        <div className="border-t border-black/5 pt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
            <span className="text-[#141416]">Supply Distribution</span>
            <span className="font-mono text-[11px] text-black/50">
              LP vs. Top 10 Whales
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-black/5">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${cappedLp}%` }}
              transition={{ duration: 0.6 }}
              className="bg-[#AB9FF2]"
            />
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${cappedWhale}%` }}
              transition={{ duration: 0.7 }}
              className="bg-amber-400"
            />
            <div className="flex-1 bg-black/10" />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] font-semibold">
            <span className="text-[#6B5CE7]">LP / Pools {cappedLp}%</span>
            <span className="text-amber-700">Top 10 Whales {cappedWhale}%</span>
            <span className="text-black/45">Others {restPct}%</span>
          </div>
        </div>
      )}

      {/* Pre-Swap Slippage Estimator */}
      <div className="border-t border-black/5 pt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-bold text-[#141416]">
            Pre-Swap Impact Check
          </span>
          <span className={`font-mono text-xs font-extrabold ${impactTone}`}>
            {impactPct === null
              ? "N/A"
              : impactPct < 0.01
                ? "<0.01% est."
                : `~${impactPct.toFixed(2)}% est.`}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-full bg-[#F5F2FF] p-1">
            {TRADE_SIZES.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTradeUsd(amt)}
                className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold transition ${
                  tradeUsd === amt
                    ? "bg-[#141416] text-white shadow-sm"
                    : "text-black/55 hover:text-[#141416]"
                }`}
              >
                ${amt >= 1000 ? `${amt / 1000}K` : amt}
              </button>
            ))}
          </div>

          <a
            href={`https://jup.ag/swap/SOL-${encodeURIComponent(report.mint)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-[#AB9FF2]/35 px-3.5 py-1.5 text-xs font-bold text-[#141416] transition hover:bg-[#AB9FF2]/60"
          >
            Jupiter
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
        <p className="mt-2 text-[11px] text-black/45">
          Pool-depth estimate only; actual DEX routing may vary.
        </p>
      </div>
    </section>
  );
}
