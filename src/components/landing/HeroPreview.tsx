"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { ArrowUpRight, Lock, AlertTriangle, Check } from "lucide-react";

const SAMPLES = [
  {
    symbol: "JUP",
    name: "Jupiter",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    verdict: "SAFE",
    score: 95,
    accent: "bg-emerald-500",
    pill: "bg-emerald-500/15 text-emerald-700",
    liquidity: "$41.2M",
    topWhale: "3.4%",
    note: "Mint & freeze revoked, deep DEX pools, clean non-LP distribution.",
  },
  {
    symbol: "PIPPIN",
    name: "Pippin",
    mint: "Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump",
    verdict: "CAUTION",
    score: 75,
    accent: "bg-amber-500",
    pill: "bg-amber-500/15 text-amber-800",
    liquidity: "$1.29M",
    topWhale: "26.5%",
    note: "Authorities revoked and liquid, but #1 non-LP wallet holds 26.5%.",
  },
  {
    symbol: "BONK",
    name: "Bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    verdict: "SAFE",
    score: 92,
    accent: "bg-emerald-500",
    pill: "bg-emerald-500/15 text-emerald-700",
    liquidity: "$28.6M",
    topWhale: "4.1%",
    note: "Verified SPL token with deep two-way volume and revoked keys.",
  },
];

export default function HeroPreview() {
  const [idx, setIdx] = useState(1);
  const item = SAMPLES[idx];

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 220, damping: 24, delay: 0.18 }}
      className="relative mx-auto mt-10 w-full max-w-md"
    >
      {/* Floating Phantom-style tactile sticker badges */}
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-4 -left-3 z-20 hidden rounded-2xl bg-[#141416] px-3.5 py-2 text-xs font-semibold text-white shadow-xl sm:flex sm:items-center sm:gap-1.5"
      >
        <Lock className="h-3.5 w-3.5 text-[#AB9FF2]" />
        SPL + Token-2022 RPC
      </motion.div>

      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -right-3 -bottom-4 z-20 hidden rounded-2xl bg-[#AB9FF2] px-3.5 py-2 text-xs font-bold text-[#141416] shadow-xl sm:block"
      >
        Solana Blink Ready
      </motion.div>

      {/* Interactive Device Card */}
      <div className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_24px_70px_-20px_rgba(20,20,22,0.16)] sm:p-6">
        {/* Sample Switcher Pills */}
        <div className="mb-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full bg-[#F5F2FF] p-1">
            {SAMPLES.map((s, i) => (
              <button
                key={s.symbol}
                type="button"
                onClick={() => setIdx(i)}
                className={`relative rounded-full px-3 py-1 text-xs font-bold transition ${
                  idx === i ? "text-[#141416]" : "text-black/45 hover:text-black"
                }`}
              >
                {idx === i && (
                  <motion.span
                    layoutId="hero-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-white shadow-sm"
                  />
                )}
                <span className="relative z-10">${s.symbol}</span>
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] font-medium text-black/40">
            LIVE PREVIEW
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={item.symbol}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xl font-extrabold tracking-[-0.03em] text-[#141416]">
                  {item.name}
                </p>
                <p className="font-mono text-xs text-black/45">
                  {item.mint.slice(0, 6)}...{item.mint.slice(-4)}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${item.pill}`}
              >
                {item.verdict === "SAFE" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {item.verdict} · {item.score}
              </span>
            </div>

            {/* Animated Score Meter */}
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F5F2FF]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${item.score}%` }}
                transition={{ type: "spring", stiffness: 180, damping: 24 }}
                className={`h-full rounded-full ${item.accent}`}
              />
            </div>

            <p className="mt-3.5 text-sm leading-relaxed font-medium text-black/70">
              {item.note}
            </p>

            {/* Clean Hairline Metrics */}
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-[#F8F7FC] p-3">
              <div>
                <p className="text-[10px] font-semibold text-black/45 uppercase">
                  Liquidity
                </p>
                <p className="font-mono text-sm font-bold text-[#141416]">
                  {item.liquidity}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-black/45 uppercase">
                  Top Whale
                </p>
                <p className="font-mono text-sm font-bold text-[#141416]">
                  {item.topWhale}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-black/45 uppercase">
                  Authorities
                </p>
                <p className="font-mono text-sm font-bold text-emerald-700">
                  Revoked
                </p>
              </div>
            </div>

            <Link
              href={`/check/${item.mint}`}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#141416] py-3 text-xs font-bold text-white transition hover:bg-black"
            >
              Run live onchain audit on ${item.symbol}
              <ArrowUpRight className="h-4 w-4 text-[#AB9FF2]" />
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
