"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowUpRight, Lock, AlertTriangle, Check, Zap } from "lucide-react";
import { AnimatedNumber } from "@/components/MotionPrimitives";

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
  const [paused, setPaused] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ["start end", "end start"],
  });
  const cardY = useTransform(scrollYProgress, [0, 0.5, 1], [26, 0, -24]);
  const cardScale = useTransform(scrollYProgress, [0, 0.45, 1], [0.95, 1, 0.97]);
  const topBadgeY = useTransform(scrollYProgress, [0, 1], [14, -18]);
  const botBadgeY = useTransform(scrollYProgress, [0, 1], [-12, 18]);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % SAMPLES.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [paused]);

  const item = SAMPLES[idx];

  return (
    <motion.div
      ref={cardRef}
      style={{ y: cardY, scale: cardScale }}
      initial={{ opacity: 0, y: 36 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 24, delay: 0.2 }}
      className="relative mx-auto mt-10 w-full max-w-md pt-3 pb-4"
    >
      {/* Floating badges — visible on mobile too */}
      <motion.div
        style={{ y: topBadgeY }}
        animate={{ rotate: [-1.5, 1.5, -1.5] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-2 left-3 z-20 flex items-center gap-1.5 rounded-2xl bg-[#141416] px-3 py-1.5 text-[11px] font-bold text-white shadow-xl sm:-left-4"
      >
        <Lock className="h-3 w-3 text-[#AB9FF2]" />
        SPL + Token-2022 RPC
      </motion.div>

      <motion.div
        style={{ y: botBadgeY }}
        animate={{ rotate: [1.5, -1.5, 1.5] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute right-3 -bottom-1 z-20 flex items-center gap-1 rounded-2xl bg-[#AB9FF2] px-3 py-1.5 text-[11px] font-extrabold text-[#141416] shadow-xl sm:-right-4"
      >
        <Zap className="h-3 w-3" />
        Solana Blink Ready
      </motion.div>

      <div className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_28px_80px_-20px_rgba(20,20,22,0.18)] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-full bg-[#F5F2FF] p-1">
            {SAMPLES.map((s, i) => (
              <motion.button
                key={s.symbol}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  setPaused(true);
                  setIdx(i);
                }}
                className={`relative rounded-full px-3 py-1 text-xs font-bold transition ${
                  idx === i ? "text-[#141416]" : "text-black/45 hover:text-black"
                }`}
              >
                {idx === i && (
                  <motion.span
                    layoutId="hero-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 28 }}
                    className="absolute inset-0 rounded-full bg-white shadow-sm"
                  />
                )}
                <span className="relative z-10">${s.symbol}</span>
              </motion.button>
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-black/45">
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-500" />
            LIVE
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={item.symbol}
            initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
            transition={{ duration: 0.28 }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="text-left">
                <p className="text-xl font-extrabold tracking-[-0.03em] text-[#141416]">
                  {item.name}
                </p>
                <p className="font-mono text-xs text-black/45">
                  {item.mint.slice(0, 6)}...{item.mint.slice(-4)}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${item.pill}`}
              >
                {item.verdict === "SAFE" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {item.verdict} · <AnimatedNumber value={item.score} />
              </span>
            </div>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F5F2FF]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${item.score}%` }}
                transition={{ type: "spring", stiffness: 160, damping: 22 }}
                className={`h-full rounded-full ${item.accent}`}
              />
            </div>

            <p className="mt-3.5 text-left text-sm leading-relaxed font-medium text-black/70">
              {item.note}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#F8F7FC] p-3 text-left">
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
                  Keys
                </p>
                <p className="font-mono text-sm font-bold text-emerald-700">
                  Revoked
                </p>
              </div>
            </div>

            <motion.div whileTap={{ scale: 0.97 }}>
              <Link
                href={`/check/${item.mint}`}
                className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#141416] py-3 text-xs font-bold text-white transition hover:bg-black"
              >
                Run live onchain audit on ${item.symbol}
                <ArrowUpRight className="h-4 w-4 text-[#AB9FF2]" />
              </Link>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
