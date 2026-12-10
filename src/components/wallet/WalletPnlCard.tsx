"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { TrendingUp, TrendingDown, Trophy, ArrowUpRight, Flame } from "lucide-react";
import type { WalletPnlSummary } from "@/lib/walletPnl";

function fmtSignedUsd(v: number): string {
  const abs = Math.abs(v);
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  if (abs >= 1) return `${sign}$${abs.toFixed(0)}`;
  if (abs > 0) return `${sign}$${abs.toFixed(2)}`;
  return "$0";
}

export default function WalletPnlCard({
  pnl,
}: {
  pnl: WalletPnlSummary | null | undefined;
}) {
  const [tab, setTab] = useState<"wins" | "losses">("wins");

  if (!pnl) return null;

  const positive = pnl.netPnlUsd >= 0;
  const tierBadge =
    pnl.tier === "SMART_MONEY"
      ? {
          cls: "bg-[#AB9FF2]/25 text-[#4C3DC9]",
          label: "Smart Money",
          icon: <Trophy className="h-3 w-3" />,
        }
      : pnl.tier === "PROFITABLE"
        ? {
            cls: "bg-emerald-500/15 text-emerald-700",
            label: "Net Profitable",
            icon: <TrendingUp className="h-3 w-3" />,
          }
        : pnl.tier === "UNDERWATER"
          ? {
              cls: "bg-rose-500/15 text-rose-700",
              label: "Underwater",
              icon: <TrendingDown className="h-3 w-3" />,
            }
          : {
              cls: "bg-black/8 text-black/65",
              label: "Active Trader",
              icon: <Flame className="h-3 w-3" />,
            };

  const rows = tab === "wins" ? pnl.topWinners : pnl.topLosers;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 240, damping: 24 }}
      className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            Solana Trading PnL · CoinGecko
          </p>
          <p
            className={`mt-1 font-mono text-2xl font-extrabold tracking-tight ${
              positive ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {fmtSignedUsd(pnl.netPnlUsd)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] font-semibold text-black/45">
            {pnl.totalTokensTraded} tokens traded · {pnl.totalBuyCount} buys /{" "}
            {pnl.totalSellCount} sells
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${tierBadge.cls}`}
        >
          {tierBadge.icon}
          {tierBadge.label}
        </span>
      </div>

      {/* Realized / Unrealized / Win Rate */}
      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#F8F7FC] p-3">
        <div>
          <p className="text-[9px] font-bold text-black/40 uppercase">Realized</p>
          <p
            className={`font-mono text-xs font-extrabold ${
              pnl.totalRealizedPnlUsd >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {fmtSignedUsd(pnl.totalRealizedPnlUsd)}
          </p>
        </div>
        <div>
          <p className="text-[9px] font-bold text-black/40 uppercase">Unrealized</p>
          <p
            className={`font-mono text-xs font-extrabold ${
              pnl.totalUnrealizedPnlUsd >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {fmtSignedUsd(pnl.totalUnrealizedPnlUsd)}
          </p>
        </div>
        <div>
          <p className="text-[9px] font-bold text-black/40 uppercase">Win Rate</p>
          <p className="font-mono text-xs font-extrabold text-[#141416]">
            {pnl.winRatePct !== null ? `${pnl.winRatePct}%` : "N/A"}
          </p>
        </div>
      </div>

      {pnl.winRatePct !== null && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between font-mono text-[10px] font-bold text-black/45">
            <span>{pnl.winCount} winning tokens</span>
            <span>{pnl.lossCount} losing tokens</span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-rose-400/35">
            <div
              style={{ width: `${pnl.winRatePct}%` }}
              className="h-full rounded-full bg-emerald-500"
            />
          </div>
        </div>
      )}

      {/* Top Wins / Top Losses */}
      {(pnl.topWinners.length > 0 || pnl.topLosers.length > 0) && (
        <div className="mt-4">
          <div className="mb-2.5 flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab("wins")}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                tab === "wins"
                  ? "bg-[#141416] text-white"
                  : "bg-[#F5F2FF] text-black/55 hover:text-[#141416]"
              }`}
            >
              Top Wins ({pnl.topWinners.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("losses")}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                tab === "losses"
                  ? "bg-[#141416] text-white"
                  : "bg-[#F5F2FF] text-black/55 hover:text-[#141416]"
              }`}
            >
              Top Losses ({pnl.topLosers.length})
            </button>
          </div>

          <div className="divide-y divide-black/5">
            {rows.length === 0 ? (
              <p className="py-3 text-center text-xs text-black/45">
                No {tab === "wins" ? "winning" : "losing"} trades recorded.
              </p>
            ) : (
              rows.map((t) => (
                <Link
                  key={t.mint}
                  href={`/check/${encodeURIComponent(t.mint)}`}
                  className="group flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {t.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.imageUrl}
                        alt={t.symbol}
                        className="h-7 w-7 shrink-0 rounded-full bg-[#F5F2FF] object-cover"
                      />
                    ) : (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5F2FF] text-[9px] font-extrabold">
                        {t.symbol.slice(0, 3)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#141416] group-hover:text-[#6B5CE7]">
                        ${t.symbol}
                      </p>
                      <p className="font-mono text-[10px] text-black/45">
                        {t.buyCount}B / {t.sellCount}S
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`font-mono text-xs font-extrabold ${
                        t.totalPnlUsd >= 0 ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {fmtSignedUsd(t.totalPnlUsd)}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-black/30 group-hover:text-[#6B5CE7]" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </motion.section>
  );
}
