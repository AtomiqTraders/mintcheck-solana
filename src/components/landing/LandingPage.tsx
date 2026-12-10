"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Search, Flame, Clipboard } from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { ScrollProgressBar } from "@/components/MotionPrimitives";
import HeroPreview from "@/components/landing/HeroPreview";
import InstallAppButton from "@/components/landing/InstallAppButton";
import FeatureBento from "@/components/landing/FeatureBento";
import type { TrendingTokenItem } from "@/lib/types";

function fmtUsd(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

const HEADLINE_WORDS = ["Know", "every", "token", "before", "you", "swap."];

export default function LandingPage() {
  const router = useRouter();
  const [mint, setMint] = useState("");
  const [trending, setTrending] = useState<TrendingTokenItem[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qMint = sp.get("mint");
      if (qMint) {
        router.replace(`/check/${encodeURIComponent(qMint)}`);
        return;
      }
    }
    fetch("/api/trending")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items)) setTrending(d.items.slice(0, 8));
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = mint.trim();
    router.push(clean ? `/check/${encodeURIComponent(clean)}` : "/app");
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) setMint(text.trim());
    } catch {}
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#F5F2FF] text-[#141416]">
      <ScrollProgressBar />

      {/* Subtle drifting ambient light-mode auras */}
      <motion.div
        animate={{ x: [0, 30, -20, 0], y: [0, -20, 20, 0], scale: [1, 1.08, 0.96, 1] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#AB9FF2]/35 blur-3xl sm:h-[420px] sm:w-[420px]"
      />

      {/* Floating Navbar */}
      <header className="sticky top-4 z-40 mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex items-center justify-between rounded-full border border-black/5 bg-white/85 px-4 py-2.5 shadow-[0_8px_30px_rgba(20,20,22,0.06)] backdrop-blur-md">
          <Link href="/" aria-label="Veto home">
            <VetoWordmark />
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-black/65 sm:flex">
            <a href="#live-tape" className="transition hover:text-[#141416]">
              Trending
            </a>
            <a href="#features" className="transition hover:text-[#141416]">
              How it works
            </a>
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
          </nav>

          <motion.div whileTap={{ scale: 0.94 }}>
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-bold text-white transition hover:bg-black"
            >
              Launch App
              <ArrowRight className="h-3.5 w-3.5 text-[#AB9FF2]" />
            </Link>
          </motion.div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto max-w-5xl px-4 pt-12 pb-10 text-center sm:px-6 sm:pt-18">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-black/5 bg-white/90 px-3.5 py-1.5 text-xs font-bold text-black/75 shadow-sm"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Solana Mainnet · CoinGecko Onchain API
        </motion.div>

        {/* Masked Word-by-Word Kinetic Headline */}
        <h1 className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[2.7rem] leading-[0.98] font-extrabold tracking-[-0.045em] text-[#141416] sm:gap-x-3.5 sm:text-7xl">
          {HEADLINE_WORDS.map((word, i) => (
            <span key={word} className="inline-block overflow-hidden py-0.5">
              <motion.span
                initial={{ y: "110%", opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 240,
                  damping: 24,
                  delay: 0.06 * i,
                }}
                className={
                  word === "before"
                    ? "inline-block rounded-2xl bg-[#AB9FF2] px-3 py-0.5 text-[#141416]"
                    : "inline-block"
                }
              >
                {word}
              </motion.span>
            </span>
          ))}
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.35 }}
          className="mx-auto mt-5 max-w-xl text-base leading-relaxed font-medium text-black/60 sm:text-lg"
        >
          Instant plain-English Solana risk verdicts—mint &amp; freeze audits,
          live DEX liquidity, and non-LP whale splits.
        </motion.p>

        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 24, delay: 0.42 }}
          className="mx-auto mt-7 flex max-w-xl items-center gap-2 rounded-full border border-black/10 bg-white p-2 shadow-[0_14px_40px_-14px_rgba(20,20,22,0.14)]"
        >
          <Search className="ml-3 h-4 w-4 shrink-0 text-black/40" />
          <input
            type="text"
            value={mint}
            onChange={(e) => setMint(e.target.value)}
            placeholder="Paste Solana mint address..."
            className="w-full bg-transparent text-sm font-medium text-[#141416] placeholder-black/40 outline-none"
          />
          <button
            type="button"
            onClick={handlePaste}
            title="Paste from clipboard"
            className="rounded-full p-2 text-black/45 transition hover:bg-black/5 hover:text-[#141416]"
          >
            <Clipboard className="h-4 w-4" />
          </button>
          <motion.button
            type="submit"
            whileTap={{ scale: 0.94 }}
            className="shrink-0 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-black"
          >
            Check
          </motion.button>
        </motion.form>

        <InstallAppButton variant="hero" />

        <HeroPreview />
      </section>

      {/* Infinite Live Trending Solana Marquee */}
      <section id="live-tape" className="py-8">
        <div className="mx-auto mb-4 flex max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#6B5CE7]" />
            <h2 className="text-sm font-extrabold tracking-tight text-[#141416]">
              Live Trending on Solana — Tap to Audit
            </h2>
          </div>
          <Link
            href="/app"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#6B5CE7] hover:underline"
          >
            Full scanner
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative overflow-hidden py-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#F5F2FF] to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#F5F2FF] to-transparent" />

          {trending.length === 0 ? (
            <div className="mx-auto flex max-w-5xl gap-3 px-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-16 flex-1 animate-pulse rounded-3xl bg-white/75" />
              ))}
            </div>
          ) : (
            <motion.div
              animate={{ x: ["0%", "-50%"] }}
              transition={{ duration: 26, repeat: Infinity, ease: "linear" }}
              className="flex w-max gap-3 px-3"
            >
              {[...trending, ...trending].map((t, i) => (
                <Link
                  key={`${t.mint}-${i}`}
                  href={`/check/${t.mint}`}
                  className="flex w-56 shrink-0 items-center justify-between rounded-3xl border border-black/5 bg-white px-4 py-3 shadow-sm transition active:scale-95"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {t.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.imageUrl}
                        alt={t.symbol}
                        className="h-9 w-9 shrink-0 rounded-full bg-[#F5F2FF] object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F2FF] text-xs font-extrabold">
                        {t.symbol.slice(0, 3)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#141416]">
                        {t.symbol}
                      </p>
                      <p className="font-mono text-[10px] text-black/45">
                        Liq {fmtUsd(t.reserveUsd)}
                      </p>
                    </div>
                  </div>
                  {t.priceChange24hPct !== null && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                        t.priceChange24hPct >= 0
                          ? "bg-emerald-500/12 text-emerald-700"
                          : "bg-rose-500/12 text-rose-700"
                      }`}
                    >
                      {t.priceChange24hPct >= 0 ? "+" : ""}
                      {t.priceChange24hPct.toFixed(1)}%
                    </span>
                  )}
                </Link>
              ))}
            </motion.div>
          )}
        </div>
      </section>

      <FeatureBento />

      {/* Bottom CTA */}
      <section className="mx-auto max-w-5xl px-4 pt-4 pb-16 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ type: "spring", stiffness: 200, damping: 24 }}
          className="rounded-[36px] bg-white p-8 text-center shadow-[0_20px_60px_-20px_rgba(20,20,22,0.12)] sm:p-14"
        >
          <h2 className="mx-auto max-w-xl text-3xl leading-[1.02] font-extrabold tracking-[-0.04em] text-[#141416] sm:text-5xl">
            Check the mint in 3 seconds. Keep your SOL.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm font-medium text-black/55">
            Zero wallet connection required to scan. Optional onchain Blink
            receipts when you want proof.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <motion.div whileTap={{ scale: 0.95 }}>
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-black"
              >
                Launch Veto Scanner
                <ArrowRight className="h-4 w-4 text-[#AB9FF2]" />
              </Link>
            </motion.div>
            <InstallAppButton variant="cta" />
            <motion.div whileTap={{ scale: 0.95 }}>
              <Link
                href="/check/Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F2FF] px-6 py-3.5 text-sm font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
              >
                Try live $PIPPIN audit
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* Required Attribution Footer */}
      <footer className="border-t border-black/5 bg-white/60 py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:px-6 sm:text-left">
          <VetoWordmark />
          <p className="text-xs font-medium text-black/55">
            Powered by{" "}
            <a
              href="https://www.coingecko.com/en/api?utm_source=veto&utm_medium=referral"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#141416] underline decoration-[#AB9FF2] decoration-2 underline-offset-2"
            >
              Coingecko API
            </a>{" "}
            · On-chain data by{" "}
            <a
              href="https://www.geckoterminal.com?utm_source=veto&utm_medium=referral"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#141416] underline decoration-[#AB9FF2] decoration-2 underline-offset-2"
            >
              GeckoTerminal
            </a>{" "}
            · Direct Solana RPC
          </p>
        </div>
      </footer>
    </div>
  );
}
