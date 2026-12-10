"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Wallet,
  Clipboard,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { AnimatedNumber, ScrollProgressBar } from "@/components/MotionPrimitives";
import ScanLoader from "@/components/scanner/ScanLoader";
import type { WalletHolding } from "@/app/api/wallet/route";

type WalletReport = {
  address: string;
  scannedAt: string;
  solBalance: number;
  solPrice: number | null;
  solValueUsd: number | null;
  totalValueUsd: number;
  atRiskUsd: number;
  healthScore: number;
  totalTokenCount: number;
  scannedTokenCount: number;
  counts: {
    safeCount: number;
    cautionCount: number;
    highRiskCount: number;
    dustCount: number;
  };
  holdings: WalletHolding[];
};

type FilterTab = "all" | "risk" | "safe" | "dust";

type InjectedProvider = {
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
};

const SAMPLE_WALLETS = [
  { label: "toly.sol", address: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg" },
  { label: "JUP Vault", address: "JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB" },
];

function fmtUsd(val: number | null): string {
  if (val === null) return "Unpriced";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  if (val > 0) return `<$1`;
  return "$0.00";
}

function fmtBal(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  if (val >= 1) return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return val.toFixed(4);
}

export default function WalletXRay({
  initialAddress,
}: {
  initialAddress?: string;
}) {
  const [input, setInput] = useState(initialAddress || "");
  const [report, setReport] = useState<WalletReport | null>(null);
  const [loading, setLoading] = useState(Boolean(initialAddress));
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [walletSheet, setWalletSheet] = useState(false);

  const runScan = useCallback(async (addr: string) => {
    const clean = addr.trim();
    if (!clean) return;
    setInput(clean);
    setLoading(true);
    setError(null);
    setWalletSheet(false);
    setFilter("all");

    try {
      const res = await fetch(`/api/wallet?address=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not scan that wallet.");
      } else {
        setReport(data as WalletReport);
        if (typeof window !== "undefined") {
          window.history.replaceState(
            {},
            "",
            `/wallet?address=${encodeURIComponent(clean)}`
          );
        }
      }
    } catch {
      setError("Network error scanning Solana wallet.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialAddress) runScan(initialAddress);
  }, [initialAddress, runScan]);

  const handleConnectWallet = async () => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      phantom?: { solana?: InjectedProvider };
      solflare?: InjectedProvider;
      solana?: InjectedProvider;
    };
    const provider = w.phantom?.solana || w.solflare || w.solana;
    if (!provider) {
      setError(null);
      setWalletSheet((prev) => !prev);
      return;
    }
    try {
      const resp = await provider.connect();
      const pubkey = resp?.publicKey?.toString();
      if (pubkey) runScan(pubkey);
    } catch {
      setError("Wallet connection cancelled.");
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) runScan(text.trim());
    } catch {}
  };

  const filtered = (report?.holdings || []).filter((h) => {
    if (filter === "risk") return h.verdict !== "SAFE";
    if (filter === "safe") return h.verdict === "SAFE";
    if (filter === "dust") return h.isDust;
    return true;
  });

  const healthColor =
    (report?.healthScore ?? 100) >= 80
      ? { pill: "bg-emerald-500/15 text-emerald-700", bar: "bg-emerald-500", label: "HEALTHY" }
      : (report?.healthScore ?? 100) >= 50
        ? { pill: "bg-amber-500/15 text-amber-800", bar: "bg-amber-500", label: "WATCH" }
        : { pill: "bg-rose-500/15 text-rose-700", bar: "bg-rose-500", label: "EXPOSED" };

  return (
    <div className="min-h-screen bg-[#F5F2FF] text-[#141416]">
      <ScrollProgressBar />
      <div className="mx-auto flex min-h-screen max-w-xl flex-col px-4 py-5 sm:px-6">
        {/* Top Floating Nav */}
        <header className="mb-5 flex items-center justify-between rounded-full border border-black/5 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur-md">
          <Link href="/" aria-label="Veto home">
            <VetoWordmark />
          </Link>
          <div className="flex items-center gap-1 rounded-full bg-[#F5F2FF] p-1 text-xs font-bold">
            <Link
              href="/app"
              className="rounded-full px-3 py-1 text-black/55 transition hover:text-[#141416]"
            >
              Token
            </Link>
            <span className="rounded-full bg-white px-3 py-1 text-[#141416] shadow-xs">
              Wallet
            </span>
          </div>
        </header>

        {/* Intro */}
        <div className="mb-4 px-1">
          <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Batch SPL + Token-2022 Audit
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.04em] text-[#141416] sm:text-3xl">
            Wallet X-Ray
          </h1>
          <p className="mt-1 text-xs font-medium text-black/55">
            Scan every token inside a Solana wallet for active mint/freeze keys,
            Token-2022 delegates, and dead liquidity in one sweep.
          </p>
        </div>

        {/* Search + Connect */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runScan(input);
          }}
          className="mb-3 flex items-center gap-1.5 rounded-full border border-black/10 bg-white p-1.5 shadow-[0_10px_30px_-14px_rgba(20,20,22,0.12)]"
        >
          <Search className="ml-3 h-4 w-4 shrink-0 text-black/40" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste any Solana wallet address..."
            className="w-full bg-transparent text-sm font-medium text-[#141416] placeholder-black/40 outline-none"
          />
          <button
            type="button"
            onClick={handlePaste}
            title="Paste wallet"
            className="rounded-full p-2 text-black/45 transition hover:bg-black/5 hover:text-[#141416]"
          >
            <Clipboard className="h-4 w-4" />
          </button>
          <motion.button
            type="submit"
            whileTap={{ scale: 0.95 }}
            disabled={loading || !input.trim()}
            className="shrink-0 rounded-full bg-[#141416] px-4 py-2 text-xs font-bold text-white transition hover:bg-black disabled:opacity-40"
          >
            Scan
          </motion.button>
        </form>

        {/* Quick Connect + Sample Wallets */}
        <div className="mb-5 flex flex-wrap items-center gap-2 px-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={handleConnectWallet}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#AB9FF2] px-3.5 py-1.5 text-xs font-extrabold text-[#141416] shadow-xs transition hover:brightness-95"
          >
            <Wallet className="h-3.5 w-3.5" />
            Connect Wallet
          </motion.button>
          {SAMPLE_WALLETS.map((s) => (
            <button
              key={s.address}
              type="button"
              onClick={() => runScan(s.address)}
              className="rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-black/65 shadow-xs transition hover:bg-white hover:text-[#141416]"
            >
              Try {s.label}
            </button>
          ))}
        </div>

        {walletSheet && (
          <div className="mb-5 rounded-3xl border border-black/5 bg-white p-4 shadow-sm">
            <p className="text-xs font-extrabold text-[#141416]">
              Open Veto inside a mobile wallet browser
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-black/55">
              Mobile Chrome cannot read wallet extensions directly. Launch inside
              Phantom or Solflare to connect, or paste any wallet address above.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={`https://phantom.app/ul/browse/${encodeURIComponent(
                  typeof window !== "undefined" ? window.location.href : "https://mintcheck-solana.vercel.app/wallet"
                )}?ref=${encodeURIComponent(
                  typeof window !== "undefined" ? window.location.origin : "https://mintcheck-solana.vercel.app"
                )}`}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#AB9FF2] px-3.5 py-2 text-xs font-extrabold text-[#141416] transition hover:brightness-95"
              >
                Open in Phantom
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href={`https://solflare.com/ul/v1/browse/${encodeURIComponent(
                  typeof window !== "undefined" ? window.location.href : "https://mintcheck-solana.vercel.app/wallet"
                )}?ref=${encodeURIComponent(
                  typeof window !== "undefined" ? window.location.origin : "https://mintcheck-solana.vercel.app"
                )}`}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#141416] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-black"
              >
                Open in Solflare
                <ArrowUpRight className="h-3.5 w-3.5 text-[#AB9FF2]" />
              </a>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-3xl bg-rose-500/10 p-4 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {loading && <ScanLoader />}

        {report && !loading && (
          <motion.main
            key={report.address}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 26 }}
            className="mb-8 space-y-4"
          >
            {/* Wallet Health Summary Card */}
            <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_20px_60px_-20px_rgba(20,20,22,0.14)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-semibold text-black/45">
                    {report.address.slice(0, 6)}...{report.address.slice(-6)}
                  </p>
                  <p className="mt-1 font-mono text-3xl font-extrabold tracking-tight text-[#141416]">
                    {fmtUsd(report.totalValueUsd)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-black/50">
                    {report.solBalance.toFixed(3)} SOL ({fmtUsd(report.solValueUsd)}) ·{" "}
                    {report.scannedTokenCount} tokens audited
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${healthColor.pill}`}
                  >
                    {healthColor.label}
                  </span>
                  <p className="mt-1 font-mono text-xs font-extrabold text-[#141416]">
                    <AnimatedNumber value={report.healthScore} />/100
                  </p>
                </div>
              </div>

              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F5F2FF]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${report.healthScore}%` }}
                  transition={{ type: "spring", stiffness: 160, damping: 24 }}
                  className={`h-full rounded-full ${healthColor.bar}`}
                />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#F8F7FC] p-3">
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    USD At Risk
                  </p>
                  <p
                    className={`font-mono text-xs font-extrabold ${
                      report.atRiskUsd > 0 ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    {fmtUsd(report.atRiskUsd)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    Flagged
                  </p>
                  <p className="font-mono text-xs font-extrabold text-amber-700">
                    {report.counts.highRiskCount + report.counts.cautionCount} tokens
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    Clean
                  </p>
                  <p className="font-mono text-xs font-extrabold text-emerald-700">
                    {report.counts.safeCount} tokens
                  </p>
                </div>
              </div>
            </section>

            {/* Filter Pills + Token List */}
            <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
              <div className="mb-4 flex rounded-full bg-[#F5F2FF] p-1">
                {(
                  [
                    { id: "all", label: `All (${report.holdings.length})` },
                    {
                      id: "risk",
                      label: `Risk (${report.counts.highRiskCount + report.counts.cautionCount})`,
                    },
                    { id: "safe", label: `Safe (${report.counts.safeCount})` },
                    { id: "dust", label: `Dust (${report.counts.dustCount})` },
                  ] as Array<{ id: FilterTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilter(t.id)}
                    className={`relative flex-1 rounded-full py-1.5 text-[11px] font-bold transition ${
                      filter === t.id
                        ? "text-[#141416]"
                        : "text-black/45 hover:text-black"
                    }`}
                  >
                    {filter === t.id && (
                      <motion.span
                        layoutId="wallet-filter"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-full bg-white shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={filter}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="divide-y divide-black/5"
                >
                  {filtered.length === 0 ? (
                    <p className="py-6 text-center text-xs font-medium text-black/45">
                      No tokens in this bucket.
                    </p>
                  ) : (
                    filtered.map((h, i) => {
                      const badge =
                        h.verdict === "SAFE"
                          ? {
                              cls: "bg-emerald-500/12 text-emerald-700",
                              icon: <ShieldCheck className="h-3 w-3" />,
                            }
                          : h.verdict === "CAUTION"
                            ? {
                                cls: "bg-amber-500/15 text-amber-800",
                                icon: <AlertTriangle className="h-3 w-3" />,
                              }
                            : {
                                cls: "bg-rose-500/12 text-rose-700",
                                icon: <ShieldAlert className="h-3 w-3" />,
                              };

                      return (
                        <motion.div
                          key={h.mint}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.3) }}
                        >
                          <Link
                            href={`/check/${encodeURIComponent(h.mint)}`}
                            className="group flex items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              {h.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={h.imageUrl}
                                  alt={h.symbol}
                                  className="mt-0.5 h-9 w-9 shrink-0 rounded-full bg-[#F5F2FF] object-cover"
                                />
                              ) : (
                                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F2FF] text-[10px] font-extrabold">
                                  {h.symbol.slice(0, 3)}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-extrabold text-[#141416] group-hover:text-[#6B5CE7]">
                                    {h.symbol}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${badge.cls}`}
                                  >
                                    {badge.icon}
                                    {h.score}
                                  </span>
                                </div>
                                <p className="mt-0.5 font-mono text-[11px] text-black/45">
                                  {fmtBal(h.balance)} · Liq {fmtUsd(h.liquidityUsd)}
                                </p>
                                {h.flags.length > 0 && (
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    {h.flags.slice(0, 2).map((f) => (
                                      <span
                                        key={f}
                                        className="rounded-md bg-[#F8F7FC] px-1.5 py-0.5 text-[10px] font-semibold text-black/60"
                                      >
                                        {f}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              <p className="font-mono text-xs font-extrabold text-[#141416]">
                                {fmtUsd(h.valueUsd)}
                              </p>
                              <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-[#6B5CE7]">
                                Audit
                                <ArrowUpRight className="h-3 w-3" />
                              </span>
                            </div>
                          </Link>
                        </motion.div>
                      );
                    })
                  )}
                </motion.div>
              </AnimatePresence>
            </section>
          </motion.main>
        )}

        <footer className="mt-auto border-t border-black/5 pt-5 text-center text-xs font-medium text-black/55">
          Powered by{" "}
          <a
            href="https://www.coingecko.com/en/api?utm_source=veto&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-[#141416] underline decoration-[#AB9FF2] decoration-2 underline-offset-2"
          >
            Coingecko API
          </a>{" "}
          · Direct Solana Mainnet RPC
        </footer>
      </div>
    </div>
  );
}
