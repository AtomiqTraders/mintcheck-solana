"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { Lock, Users, Zap, CheckCircle2, ShieldAlert } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 200, damping: 24 },
  },
};

export default function FeatureBento() {
  const darkBandRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: darkBandRef,
    offset: ["start end", "center center"],
  });
  const darkScale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);
  const darkY = useTransform(scrollYProgress, [0, 1], [40, 0]);

  return (
    <section id="features" className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <motion.div
        variants={fadeUp}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.3 }}
        className="mb-9 max-w-2xl"
      >
        <p className="mb-2 text-xs font-extrabold tracking-[0.14em] text-[#6B5CE7] uppercase">
          Built for real swaps
        </p>
        <h2 className="text-3xl leading-[1.02] font-extrabold tracking-[-0.04em] text-[#141416] sm:text-5xl">
          Everything you normally miss in 12 open tabs.
        </h2>
      </motion.div>

      <div className="grid gap-5 md:grid-cols-2">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.25 }}
          whileHover={{ y: -5 }}
          whileTap={{ scale: 0.99 }}
          className="flex flex-col justify-between rounded-[32px] bg-white p-7 shadow-[0_14px_45px_-16px_rgba(20,20,22,0.09)]"
        >
          <div>
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5F2FF] text-[#6B5CE7]">
              <Users className="h-5 w-5" />
            </span>
            <h3 className="text-2xl font-extrabold tracking-[-0.03em] text-[#141416]">
              Whales separated from liquidity pools.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-black/60">
              Veto strips out labeled Raydium, Orca, and Meteora pool vaults
              using CoinGecko Analyst holder data so you see true whale risk.
            </p>
          </div>

          <div className="mt-7 rounded-2xl bg-[#F8F7FC] p-4">
            <div className="mb-2 flex justify-between font-mono text-[11px] font-semibold">
              <span className="text-[#6B5CE7]">LP 18%</span>
              <span className="text-amber-700">Whales 26.5%</span>
              <span className="text-black/45">Rest 55.5%</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-black/5">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: "18%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                className="bg-[#AB9FF2]"
              />
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: "26.5%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="bg-amber-400"
              />
              <div className="flex-1 bg-black/10" />
            </div>
          </div>
        </motion.div>

        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.25 }}
          whileHover={{ y: -5 }}
          whileTap={{ scale: 0.99 }}
          className="relative flex flex-col justify-between overflow-hidden rounded-[32px] bg-[#AB9FF2] p-7 text-[#141416] shadow-[0_14px_45px_-16px_rgba(171,159,242,0.55)]"
        >
          <div>
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#141416] text-[#AB9FF2]">
              <Zap className="h-5 w-5" />
            </span>
            <h3 className="text-2xl font-extrabold tracking-[-0.03em]">
              Shareable Solana Blinks &amp; onchain receipts.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#141416]/75">
              Paste any Veto Blink into a group chat or dial.to. Anyone can
              inspect live safety data and sign a zero-transfer Memo receipt.
            </p>
          </div>

          <div className="relative mt-7 overflow-hidden rounded-2xl bg-[#141416] p-4 text-white">
            <motion.div
              animate={{ x: ["-120%", "220%"] }}
              transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 1.8, ease: "easeInOut" }}
              className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent"
            />
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#AB9FF2]">solana-action</span>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                X-Action 2.4
              </span>
            </div>
            <p className="mt-2 text-sm font-bold">
              Attest $JUP (95/100) Onchain
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-white/55">
              MemoSq4g...fcHr · 0 SOL transferred
            </p>
          </div>
        </motion.div>
      </div>

      {/* Scroll-scrubbed Dark Security Band */}
      <motion.div
        ref={darkBandRef}
        style={{ scale: darkScale, y: darkY }}
        className="mt-5 rounded-[36px] bg-[#141416] p-7 text-white shadow-2xl sm:p-10"
      >
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#AB9FF2]">
              <Lock className="h-3.5 w-3.5" />
              Direct Solana Mainnet RPC
            </span>
            <h3 className="text-3xl leading-[1.04] font-extrabold tracking-[-0.035em] sm:text-4xl">
              Your wallet trusts what it signs. Verify the mint first.
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-white/65">
              Veto reads raw SPL and Token-2022 mint accounts directly off
              Solana Mainnet—catching active mint keys, freeze authorities, and
              hidden clawback delegates.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              { label: "Mint Authority", status: "Revoked", ok: true, detail: "Supply cannot be diluted" },
              { label: "Freeze Authority", status: "Revoked", ok: true, detail: "Wallets cannot be frozen" },
              { label: "Token-2022 Delegate", status: "Scanned", ok: true, detail: "Flags permanent clawbacks" },
              { label: "24h Honeypot Flow", status: "Active", ok: false, detail: "Catches buys with 0 sells" },
            ].map((row, idx) => (
              <motion.div
                key={row.label}
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{
                  type: "spring",
                  stiffness: 240,
                  damping: 24,
                  delay: idx * 0.08,
                }}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  {row.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-white">{row.label}</p>
                    <p className="text-[11px] text-white/50">{row.detail}</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#AB9FF2]">
                  {row.status}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
