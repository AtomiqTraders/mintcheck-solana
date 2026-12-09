"use client";

import { motion } from "motion/react";
import { Lock, Users, Zap, CheckCircle2, ShieldAlert } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 26 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 220, damping: 24 },
  },
};

export default function FeatureBento() {
  return (
    <section id="features" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <motion.div
        variants={fadeUp}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        className="mb-10 max-w-2xl"
      >
        <p className="mb-2 text-xs font-extrabold tracking-[0.14em] text-[#6B5CE7] uppercase">
          Built for real swaps
        </p>
        <h2 className="text-3xl leading-[1.02] font-extrabold tracking-[-0.04em] text-[#141416] sm:text-5xl">
          Everything you normally miss in 12 open tabs.
        </h2>
      </motion.div>

      {/* Top 2 Light Bento Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Card 1: Whale vs LP X-Ray */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          whileHover={{ y: -4 }}
          className="flex flex-col justify-between rounded-[32px] bg-white p-7 shadow-[0_12px_40px_-16px_rgba(20,20,22,0.08)]"
        >
          <div>
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5F2FF] text-[#6B5CE7]">
              <Users className="h-5 w-5" />
            </span>
            <h3 className="text-2xl font-extrabold tracking-[-0.03em] text-[#141416]">
              Whales separated from liquidity pools.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-black/60">
              Standard scanners panic over Raydium vaults. Veto uses CoinGecko
              Analyst holder labels to strip out LP accounts and expose real
              whale concentration.
            </p>
          </div>

          <div className="mt-7 rounded-2xl bg-[#F8F7FC] p-4">
            <div className="mb-2 flex justify-between font-mono text-[11px] font-semibold">
              <span className="text-[#6B5CE7]">LP / Pools 18%</span>
              <span className="text-amber-700">Top Whales 26.5%</span>
              <span className="text-black/45">Rest 55.5%</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-black/5">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: "18%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.7 }}
                className="bg-[#AB9FF2]"
              />
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: "26.5%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.85, delay: 0.1 }}
                className="bg-amber-400"
              />
              <div className="flex-1 bg-black/10" />
            </div>
          </div>
        </motion.div>

        {/* Card 2: Native Solana Blinks */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          whileHover={{ y: -4 }}
          className="flex flex-col justify-between rounded-[32px] bg-[#AB9FF2] p-7 text-[#141416] shadow-[0_12px_40px_-16px_rgba(171,159,242,0.55)]"
        >
          <div>
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#141416] text-[#AB9FF2]">
              <Zap className="h-5 w-5" />
            </span>
            <h3 className="text-2xl font-extrabold tracking-[-0.03em]">
              Shareable Solana Blinks &amp; onchain receipts.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#141416]/75">
              Drop any Veto check into a group chat or Blink client. Anyone can
              verify live liquidity and sign a zero-transfer Solana Memo
              attestation in one tap.
            </p>
          </div>

          <div className="mt-7 rounded-2xl bg-[#141416] p-4 text-white">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#AB9FF2]">solana-action</span>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                X-Action-Version 2.4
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

      {/* Phantom-Style Dark High-Contrast Security Band */}
      <motion.div
        variants={fadeUp}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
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
              Before you swap, Veto reads the raw SPL and Token-2022 mint
              account directly off Solana Mainnet—catching active mint keys,
              freeze authorities, and Token-2022 permanent delegates that price
              charts hide.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                label: "Mint Authority",
                status: "Revoked",
                ok: true,
                detail: "Supply cannot be diluted",
              },
              {
                label: "Freeze Authority",
                status: "Revoked",
                ok: true,
                detail: "Wallets cannot be blacklisted",
              },
              {
                label: "Token-2022 Permanent Delegate",
                status: "Scanned",
                ok: true,
                detail: "Checks hidden clawback extensions",
              },
              {
                label: "24h One-Sided Honeypot Flow",
                status: "Flagged",
                ok: false,
                detail: "Detects buys with zero sells",
              },
            ].map((row) => (
              <div
                key={row.label}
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
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
