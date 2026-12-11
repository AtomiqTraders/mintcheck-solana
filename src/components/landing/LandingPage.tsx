"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  Radio,
  Scale,
  Wallet,
  Activity,
  Zap,
  Sparkles,
  Search,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { ScrollProgressBar } from "@/components/MotionPrimitives";
import HeroPreview from "@/components/landing/HeroPreview";
import InstallAppButton from "@/components/landing/InstallAppButton";
import TickerSearchDropdown from "@/components/scanner/TickerSearchDropdown";

const HERO_QUICK = [
  { label: "$PIPPIN", mint: "Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump" },
  { label: "$BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { label: "$JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { label: "$WIF", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
];

const SUITE_CARDS = [
  {
    href: "/app",
    tag: "Swap Guard + Risk Diffs",
    title: "Token Safety, Quote Guard & Tape",
    desc: "Scan any ticker or mint for SAFE / CAUTION / HIGH RISK verdicts, Pre-Swap Quote & Safe Size guards (1% / 3% slip), risk-diff tracking across scans, one-tap Copy Receipts, and a 10s auto-refreshing DEX tape.",
    pills: ["Quote & Safe Size", "Risk Diffs", "Copy Receipt"],
    icon: ShieldCheck,
    accent: "bg-emerald-500/12 text-emerald-700",
  },
  {
    href: "/radar",
    tag: "Discovery + Megafilter",
    title: "Rug Radar & Safe Gems",
    desc: "Screen brand-new Solana DEX launches in real time—or flip to Safe Gems powered by CoinGecko Megafilter (GT 75+, verified socials, $25K+ liquidity) layered with batched Solana RPC authority checks.",
    pills: ["New Pools", "Safe Gems", "Batched RPC"],
    icon: Radio,
    accent: "bg-rose-500/12 text-rose-700",
  },
  {
    href: "/compare",
    tag: "Head-to-Head",
    title: "Side-by-Side Token Compare",
    desc: "Pit any two Solana tokens against each other across Veto score, DEX liquidity, estimated swap impact, top non-LP whale share, 24h buy pressure, and authority keys with shareable VS links.",
    pills: ["6 Battle Metrics", "Quick VS Picker"],
    icon: Scale,
    accent: "bg-[#AB9FF2]/25 text-[#4C3DC9]",
  },
  {
    href: "/wallet",
    tag: "Portfolio + Smart Money",
    title: "Wallet X-Ray, PnL & Activity Feed",
    desc: "Audit SPL & Token-2022 holdings in one sweep alongside CoinGecko Solana Net PnL, Win Rate, Smart-Money badges, batch Refresh All, PnL/win-rate sorting, and a live Smart-Money Token Activity feed.",
    pills: ["Batch Refresh", "Solana PnL", "Smart-Money Feed"],
    icon: Wallet,
    accent: "bg-amber-500/15 text-amber-800",
  },
];

const DATA_PILLARS = [
  {
    icon: Activity,
    title: "Live CoinGecko Onchain + Route Data",
    body: "Combines CoinGecko pools, Megafilter, top holders, OHLCV, live trades, and Solana Wallet PnL with pre-swap route quotes and safe-size estimation.",
  },
  {
    icon: Zap,
    title: "Direct Solana Mainnet RPC + Blinks",
    body: "Verifies SPL & Token-2022 mint, freeze, and permanent delegate authorities directly on-chain, plus serves live GET/POST Solana Actions & Blinks.",
  },
  {
    icon: TrendingUp,
    title: "Risk Diffs & Shareable Receipts",
    body: "Tracks score, liquidity, and whale shifts across scans, formats one-tap shareable audit receipts, and lets you inspect trader bags from the live tape.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      router.push("/app");
      return;
    }
    if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(clean)) {
      router.push(`/check/${encodeURIComponent(clean)}`);
    } else {
      router.push(`/app?q=${encodeURIComponent(clean)}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F2FF] text-[#141416]">
      <ScrollProgressBar />

      {/* Top Floating Nav */}
      <div className="sticky top-3 z-40 mx-auto max-w-5xl px-4">
        <header className="flex items-center justify-between rounded-full border border-black/5 bg-white/85 px-4 py-2.5 shadow-[0_12px_35px_-16px_rgba(20,20,22,0.16)] backdrop-blur-md sm:px-5">
          <Link href="/" aria-label="Veto home">
            <VetoWordmark />
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-bold text-black/60 md:flex">
            <Link href="/app" className="transition hover:text-[#141416]">
              Scanner
            </Link>
            <Link href="/radar" className="transition hover:text-[#141416]">
              Rug Radar
            </Link>
            <Link href="/compare" className="transition hover:text-[#141416]">
              Compare
            </Link>
            <Link href="/wallet" className="transition hover:text-[#141416]">
              Wallet X-Ray
            </Link>
            <Link href="/launch" className="transition hover:text-[#141416]">
              Safe Launch
            </Link>
          </nav>

          <motion.div whileTap={{ scale: 0.95 }}>
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-black"
            >
              Launch App
              <ArrowRight className="h-3.5 w-3.5 text-[#AB9FF2]" />
            </Link>
          </motion.div>
        </header>
      </div>

      {/* Hero Section */}
      <section className="mx-auto max-w-5xl px-4 pt-12 pb-10 text-center sm:px-6 sm:pt-16">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-black/5 bg-white/90 px-3.5 py-1.5 text-[11px] font-extrabold text-[#4C3DC9] shadow-xs"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#6B5CE7]" />
          Live Solana Pre-Swap Safety · Swap Guards, Risk Diffs &amp; Smart Money
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="mx-auto max-w-3xl text-4xl leading-[1.04] font-extrabold tracking-[-0.045em] text-[#141416] sm:text-6xl"
        >
          Veto bad Solana swaps{" "}
          <span className="bg-gradient-to-r from-[#6B5CE7] to-[#9B8AFB] bg-clip-text text-transparent">
            before you sign.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="mx-auto mt-4 max-w-xl text-sm leading-relaxed font-medium text-black/60 sm:text-base"
        >
          Mobile-first Solana audit &amp; execution safety—check quote impact
          and safe sizing, track risk diffs, compare pools, and monitor smart
          money in one place.
        </motion.p>

        {/* Interactive Hero Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.14 }}
          className="mx-auto mt-7 max-w-lg text-left"
        >
          <form
            onSubmit={handleHeroSubmit}
            className="flex items-center gap-1.5 rounded-full border border-black/10 bg-white p-1.5 shadow-[0_18px_45px_-18px_rgba(20,20,22,0.18)]"
          >
            <Search className="ml-3 h-4 w-4 shrink-0 text-black/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ticker (BONK, WIF, JUP) or paste mint..."
              className="w-full bg-transparent text-sm font-medium text-[#141416] placeholder-black/40 outline-none"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.95 }}
              className="shrink-0 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-black"
            >
              Audit
            </motion.button>
          </form>

          <div className="mt-2">
            <TickerSearchDropdown
              query={query}
              onSelect={(mint) => router.push(`/check/${encodeURIComponent(mint)}`)}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-[11px] font-bold text-black/40">Try live:</span>
            {HERO_QUICK.map((q) => (
              <Link
                key={q.mint}
                href={`/check/${encodeURIComponent(q.mint)}`}
                className="rounded-full bg-white/85 px-3 py-1 text-[11px] font-extrabold text-black/70 shadow-2xs transition hover:bg-white hover:text-[#6B5CE7]"
              >
                {q.label}
              </Link>
            ))}
          </div>
        </motion.div>

        {/* Primary Quick Mode Pills */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/radar"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#141416] shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <Radio className="h-3.5 w-3.5 text-rose-600" />
            Open Rug Radar
          </Link>
          <Link
            href="/wallet"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#141416] shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <Wallet className="h-3.5 w-3.5 text-[#6B5CE7]" />
            Wallet X-Ray + PnL
          </Link>
          <Link
            href="/compare"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#141416] shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
          >
            <Scale className="h-3.5 w-3.5 text-emerald-600" />
            Compare Tokens
          </Link>
        </div>

        <InstallAppButton variant="hero" />

        <HeroPreview />
      </section>

      {/* 4-Mode Product Suite Bento */}
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="mb-8 text-center">
          <p className="text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            Four Modes · Zero Clutter
          </p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em] text-[#141416] sm:text-4xl">
            Everything you check before hitting swap.
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm font-medium text-black/55">
            Heavy onchain math runs on the server; you get plain-English
            verdicts, safe-size estimates, risk diffs, and one-tap receipts.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SUITE_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.href}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
              >
                <Link
                  href={card.href}
                  className="group flex h-full flex-col justify-between rounded-[32px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_-20px_rgba(20,20,22,0.12)] transition hover:-translate-y-1 hover:border-[#AB9FF2]/60 hover:shadow-[0_22px_50px_-22px_rgba(107,92,231,0.22)]"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${card.accent}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {card.tag}
                      </span>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F2FF] text-[#141416] transition group-hover:bg-[#141416] group-hover:text-white">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>

                    <h3 className="text-xl font-extrabold tracking-[-0.03em] text-[#141416] group-hover:text-[#6B5CE7]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed font-medium text-black/60 sm:text-sm">
                      {card.desc}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {card.pills.map((p) => (
                      <span
                        key={p}
                        className="rounded-full bg-[#F8F7FC] px-2.5 py-1 text-[11px] font-bold text-black/60"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Under-the-Hood Architecture Strip */}
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {DATA_PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="rounded-[28px] border border-black/5 bg-white/80 p-5 shadow-2xs"
              >
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5F2FF] text-[#6B5CE7]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-extrabold text-[#141416]">
                  {p.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed font-medium text-black/55">
                  {p.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Solana Blinks + Dynamic Score Cards Highlight */}
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="rounded-[36px] bg-[#141416] p-7 text-white shadow-[0_24px_65px_-24px_rgba(20,20,22,0.5)] sm:p-10">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-bold text-[#AB9FF2] uppercase">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Solana Blinks · Dynamic Score Cards · Installable PWA
              </div>
              <h2 className="text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
                Share a live safety receipt anywhere traders talk.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-white/70 sm:text-sm">
                Every audit link generates an auto-rendered X &amp; Telegram
                Score Card, a one-tap text receipt, and a live Solana Action/Blink
                endpoint—so friends see the risk verdict right in their feed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <InstallAppButton variant="cta" />
              <motion.div whileTap={{ scale: 0.95 }}>
                <Link
                  href="/check/Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-6 py-3.5 text-sm font-extrabold text-[#141416] transition hover:bg-[#F5F2FF]"
                >
                  Try Live Audit
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer with CoinGecko Attribution */}
      <footer className="mx-auto max-w-5xl px-4 pt-8 pb-12 text-center text-xs font-medium text-black/55 sm:px-6">
        <p>
          Market, pool, holder, trade, Megafilter &amp; Solana Wallet PnL data
          powered by{" "}
          <a
            href="https://www.coingecko.com/en/api?utm_source=veto&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-[#141416] underline decoration-[#AB9FF2] decoration-2 underline-offset-2"
          >
            Coingecko API
          </a>{" "}
          · Authority verification via Direct Solana Mainnet RPC.
        </p>
      </footer>
    </div>
  );
}
