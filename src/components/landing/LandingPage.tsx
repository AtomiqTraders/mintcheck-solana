"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Search, Flame, Clipboard } from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import HeroPreview from "@/components/landing/HeroPreview";
import FeatureBento from "@/components/landing/FeatureBento";
import type { TrendingTokenItem } from "@/lib/types";

function fmtUsd(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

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
        if (Array.isArray(d.items)) setTrending(d.items.slice(0, 6));
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = mint.trim();
    if (!clean) {
      router.push("/app");
      return;
    }
    router.push(`/check/${encodeURIComponent(clean)}`);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) setMint(text.trim());
    } catch {}
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F5F2FF] text-[#141416]">
      {/* Floating Phantom-style Pill Navbar */}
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
          </nav>

          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-bold text-white transition hover:scale-[1.02] hover:bg-black"
          >
            Launch App
            <ArrowRight className="h-3.5 w-3.5 text-[#AB9FF2]" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-5xl px-4 pt-14 pb-12 text-center sm:px-6 sm:pt-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-black/5 bg-white px-3.5 py-1.5 text-xs font-bold text-black/75 shadow-sm"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Live on Solana Mainnet · CoinGecko Onchain API
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 24, delay: 0.05 }}
          className="mx-auto max-w-3xl text-[2.7rem] leading-[0.95] font-extrabold tracking-[-0.045em] text-[#141416] sm:text-7xl"
        >
          Know every token{" "}
          <span className="inline-block rounded-2xl bg-[#AB9FF2] px-3 py-0.5 text-[#141416]">
            before
          </span>{" "}
          you swap.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.12 }}
          className="mx-auto mt-5 max-w-xl text-base leading-relaxed font-medium text-black/60 sm:text-lg"
        >
          Paste any Solana mint address for an instant plain-English verdict—
          mint &amp; freeze audits, real DEX liquidity, and non-LP whale splits.
        </motion.p>

        {/* Live Search Pill inside Hero */}
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.16 }}
          className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-full border border-black/10 bg-white p-2 shadow-[0_14px_40px_-14px_rgba(20,20,22,0.14)]"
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
            className="hidden rounded-full p-2 text-black/45 transition hover:bg-black/5 hover:text-[#141416] sm:inline-flex"
          >
            <Clipboard className="h-4 w-4" />
          </button>
          <button
            type="submit"
            className="shrink-0 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-black"
          >
            Check Token
          </button>
        </motion.form>

        {/* Interactive Floating Preview Card */}
        <HeroPreview />
      </section>

      {/* Live Trending Solana Strip (Real CoinGecko Data) */}
      <section id="live-tape" className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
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
            Open full scanner
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {trending.length === 0
            ? [1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-20 animate-pulse rounded-3xl bg-white/70"
                />
              ))
            : trending.map((t, i) => (
                <motion.div
                  key={t.mint}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.04 }}
                >
                  <Link
                    href={`/check/${t.mint}`}
                    className="flex items-center justify-between rounded-3xl border border-black/5 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {t.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={t.imageUrl}
                          alt={t.symbol}
                          className="h-10 w-10 shrink-0 rounded-full bg-[#F5F2FF] object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F2FF] text-xs font-extrabold">
                          {t.symbol.slice(0, 3)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[#141416]">
                          {t.symbol}
                        </p>
                        <p className="font-mono text-[11px] text-black/45">
                          Liq {fmtUsd(t.reserveUsd)}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {t.priceChange24hPct !== null && (
                        <span
                          className={`rounded-full px-2.5 py-1 font-mono text-xs font-bold ${
                            t.priceChange24hPct >= 0
                              ? "bg-emerald-500/12 text-emerald-700"
                              : "bg-rose-500/12 text-rose-700"
                          }`}
                        >
                          {t.priceChange24hPct >= 0 ? "+" : ""}
                          {t.priceChange24hPct.toFixed(1)}%
                        </span>
                      )}
                    </div>
                  </Link>
                </motion.div>
              ))}
        </div>
      </section>

      {/* Feature Bento + Dark Security Spotlight */}
      <FeatureBento />

      {/* Bottom CTA Banner */}
      <section className="mx-auto max-w-5xl px-4 pt-4 pb-16 sm:px-6">
        <div className="rounded-[36px] bg-white p-8 text-center shadow-[0_20px_60px_-20px_rgba(20,20,22,0.12)] sm:p-14">
          <h2 className="mx-auto max-w-xl text-3xl leading-[1.02] font-extrabold tracking-[-0.04em] text-[#141416] sm:text-5xl">
            Check the mint in 3 seconds. Keep your SOL.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm font-medium text-black/55">
            Zero wallet connection required to scan. Optional onchain Blink
            receipts when you want proof.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-3.5 text-sm font-bold text-white transition hover:scale-[1.02] hover:bg-black"
            >
              Launch Veto Scanner
              <ArrowRight className="h-4 w-4 text-[#AB9FF2]" />
            </Link>
            <Link
              href="/check/Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F2FF] px-6 py-3.5 text-sm font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
            >
              Try live $PIPPIN audit
            </Link>
          </div>
        </div>
      </section>

      {/* Required CoinGecko & GeckoTerminal Attribution Footer */}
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
