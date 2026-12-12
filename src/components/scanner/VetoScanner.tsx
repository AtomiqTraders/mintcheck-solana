"use client";

import { detectSpoofRisk } from "@/lib/spoofDetector";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Search,
  Clipboard,
  Copy,
  Check,
  Share2,
  ExternalLink,
  Loader2,
  Flame,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert, Scale } from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { VetoNavTabs } from "@/components/VetoNavTabs";
import { AnimatedNumber, ScrollProgressBar } from "@/components/MotionPrimitives";
import ScanLoader from "@/components/scanner/ScanLoader";
import Sparkline from "@/components/scanner/Sparkline";
import TelemetryCard from "@/components/scanner/TelemetryCard";
import AuditTabs from "@/components/scanner/AuditTabs";
import LiveTradeTape from "@/components/scanner/LiveTradeTape";
import SwapGuardCard from "@/components/scanner/SwapGuardCard";
import DeployerLpCard from "@/components/scanner/DeployerLpCard";
import SwapBriefCard from "@/components/scanner/SwapBriefCard";
import TickerSearchDropdown from "@/components/scanner/TickerSearchDropdown";
import WatchlistBar from "@/components/scanner/WatchlistBar";
import type { MintCheckReport, TrendingTokenItem } from "@/lib/types";

const QUICK = [
  { symbol: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { symbol: "PIPPIN", mint: "Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump" },
  { symbol: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { symbol: "USDC", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
];

function fmtUsd(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(2)}`;
}

function fmtPrice(val: number | null): string {
  if (val === null) return "N/A";
  if (val >= 1) return `$${val.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;
  if (val >= 0.0001) return `$${val.toFixed(6)}`;
  return `$${val.toExponential(3)}`;
}

function shortAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 5)}...${addr.slice(-4)}`;
}

export default function VetoScanner({ initialMint }: { initialMint?: string }) {
  const [input, setInput] = useState(initialMint || "");
  const [report, setReport] = useState<MintCheckReport | null>(null);
  const [loading, setLoading] = useState(Boolean(initialMint));
  const [error, setError] = useState<string | null>(null);
  const [trending, setTrending] = useState<TrendingTokenItem[]>([]);
  const [copied, setCopied] = useState<"mint" | "link" | "blink" | null>(null);

  const runCheck = useCallback(async (mintAddr: string) => {
    const clean = mintAddr.trim();
    if (!clean) return;
    setInput(clean);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/check?mint=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setReport(null);
        setError(data.error || "Could not inspect that Solana mint.");
      } else {
        setReport(data as MintCheckReport);
        if (typeof window !== "undefined") {
          window.history.replaceState({}, "", `/check/${encodeURIComponent(clean)}`);
        }
      }
    } catch {
      setError("Network error contacting Veto API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialMint) runCheck(initialMint);
  }, [initialMint, runCheck]);

  useEffect(() => {
    fetch("/api/trending")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items)) setTrending(d.items.slice(0, 6));
      })
      .catch(() => {});
  }, []);

  const copyText = async (kind: "mint" | "link" | "blink", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1600);
    } catch {}
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) runCheck(text.trim());
    } catch {}
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const blinkActionUrl =
    report && origin
      ? `${origin}/api/actions/check/${encodeURIComponent(report.mint)}`
      : "";
  const blinkPreviewPath = report ? `/blink/${encodeURIComponent(report.mint)}` : null;

  const style =
    report?.verdict === "SAFE"
      ? {
          pill: "bg-emerald-500/15 text-emerald-700",
          bar: "bg-emerald-500",
          label: "SAFE",
          icon: <ShieldCheck className="h-4 w-4" />,
        }
      : report?.verdict === "CAUTION"
        ? {
            pill: "bg-amber-500/15 text-amber-800",
            bar: "bg-amber-500",
            label: "CAUTION",
            icon: <AlertTriangle className="h-4 w-4" />,
          }
        : {
            pill: "bg-rose-500/15 text-rose-700",
            bar: "bg-rose-500",
            label: "HIGH RISK",
            icon: <ShieldAlert className="h-4 w-4" />,
          };

  const router = useRouter();
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [rivalInput, setRivalInput] = useState("");
  const [rivalBusy, setRivalBusy] = useState(false);

  const copyReceipt = async () => {
    if (!report) return;
    const liqStr = report.token.totalReserveUsd !== null ? (report.token.totalReserveUsd >= 1_000_000 ? `${(report.token.totalReserveUsd / 1_000_000).toFixed(2)}M` : `${(report.token.totalReserveUsd / 1000).toFixed(1)}K`) : "N/A";
    const whaleStr = report.holders.topHolderNonLpPct !== null ? `${report.holders.topHolderNonLpPct.toFixed(1)}%` : "N/A";
    const receipt = [
      `Veto Receipt · $${report.token.symbol} (${report.verdict} · ${report.score}/100)`,
      `Liq: ${liqStr} · Top Non-LP Whale: ${whaleStr}`,
      `https://mintcheck-solana.vercel.app/check/${report.mint}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(receipt);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 1800);
    } catch {}
  };

  const launchQuickCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report) return;
    const raw = rivalInput.trim();
    if (!raw) return;
    if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw)) {
      router.push(`/compare?a=${encodeURIComponent(report.mint)}&b=${encodeURIComponent(raw)}`);
      return;
    }
    setRivalBusy(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(raw)}`);
      const json = await res.json();
      const topMint = json?.results?.[0]?.mint;
      if (topMint) {
        router.push(`/compare?a=${encodeURIComponent(report.mint)}&b=${encodeURIComponent(topMint)}`);
      }
    } finally {
      setRivalBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F2FF] text-[#141416]">
      <ScrollProgressBar />
      <div className="mx-auto flex min-h-screen max-w-xl flex-col px-4 py-5 sm:px-6">
        {/* Top Floating Bar */}
        <header className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-3xl sm:rounded-full border border-black/5 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur-md gap-2">
          <Link href="/" aria-label="Back to Veto home">
            <VetoWordmark />
          </Link>
          <div className="flex items-center gap-0.5 rounded-full bg-[#F5F2FF] p-0.5 text-[10px] font-bold sm:p-1 sm:text-[11px]">
            <span className="rounded-full bg-white px-2 py-1 text-[#141416] shadow-xs sm:px-2.5 sm:px-2.5">
              Token
            </span>
            <Link
              href="/radar"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Radar
            </Link>
            <Link
              href="/compare"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              VS
            </Link>
            <Link
              href="/wallet"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Wallet
            </Link>
            <Link
              href="/coins"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >Coins</Link>
            <Link
              href="/launch"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Launch
            </Link>
          </div>
        </header>

        {/* Search Pill */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const raw = input.trim();
            if (!raw) return;
            if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw)) {
              runCheck(raw);
              return;
            }
            setLoading(true);
            setError(null);
            try {
              const res = await fetch(`/api/search?q=${encodeURIComponent(raw)}`);
              const json = await res.json();
              const topMint = json?.results?.[0]?.mint;
              if (topMint) {
                setInput(topMint);
                runCheck(topMint);
              } else {
                setLoading(false);
                setError(`No Solana token found matching "${raw}". Try a ticker or paste a mint address.`);
              }
            } catch {
              setLoading(false);
              setError("Could not search ticker right now. Paste a Solana mint address.");
            }
          }}
          className="mb-3 flex items-center gap-1.5 rounded-full border border-black/10 bg-white p-1.5 shadow-[0_10px_30px_-14px_rgba(20,20,22,0.12)] transition-all duration-200 focus-within:border-[#AB9FF2] focus-within:ring-4 focus-within:ring-[#AB9FF2]/15"
        >
          <Search className="ml-3 h-4 w-4 shrink-0 text-black/40" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search ticker (BONK, WIF) or paste mint..."
            className="w-full bg-transparent text-sm font-medium text-[#141416] placeholder-black/40 outline-none"
          />
          <button
            type="button"
            onClick={handlePaste}
            title="Paste & Check"
            className="rounded-full p-2 text-black/45 transition hover:bg-black/5 hover:text-[#141416]"
          >
            <Clipboard className="h-4 w-4" />
          </button>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="shrink-0 rounded-full bg-[#141416] px-4 py-2 text-xs font-bold text-white transition hover:bg-black disabled:opacity-40"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check"}
          </button>
        </form>

        <WatchlistBar
          currentToken={
            report
              ? {
                  mint: report.mint,
                  symbol: report.token.symbol,
                  name: report.token.name,
                  score: report.score,
                  verdict: report.verdict,
                  liquidityUsd: report.token.totalReserveUsd,
                  topWhalePct: report.holders.topHolderNonLpPct,
                  savedAt: Date.now(),
                }
              : null
          }
          onSelect={(mint) => {
            setInput(mint);
            runCheck(mint);
          }}
        />

        {/* Quick Test Pills */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5 px-1">
          {QUICK.map((q) => (
            <button
              key={q.mint}
              type="button"
              onClick={() => runCheck(q.mint)}
              className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-black/65 shadow-xs transition hover:bg-white hover:text-[#141416]"
            >
              ${q.symbol}
            </button>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="mb-5 rounded-3xl bg-rose-500/10 p-4 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {/* Loading State */}
        {loading && <ScanLoader />}

        {/* Active Safety Report */}
        {report && !loading && (
          <motion.main
            key={report.mint}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="mb-8 space-y-4"
          >
            {/* Hero Verdict Card */}
            <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_20px_60px_-20px_rgba(20,20,22,0.14)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {report.token.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={report.token.imageUrl}
                      alt={report.token.symbol}
                      className="h-11 w-11 shrink-0 rounded-full bg-[#F5F2FF] object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F5F2FF] text-xs font-extrabold">
                      {report.token.symbol.slice(0, 3)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h1 className="truncate text-base font-extrabold tracking-[-0.03em] text-[#141416] sm:text-lg">
                      {report.token.name}
                    </h1>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="max-w-[96px] truncate text-[11px] font-bold text-black/45 uppercase">
                        ${report.token.symbol}
                      </span>
                      <span className="text-black/25">·</span>
                      <button
                        type="button"
                        onClick={() => copyText("mint", report.mint)}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-black/50 hover:text-[#141416]"
                      >
                        <span>{shortAddr(report.mint)}</span>
                        {copied === "mint" ? (
                          <Check className="h-3 w-3 shrink-0 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3 shrink-0" />
                        )}
                      </button>
                      <span className="rounded-md bg-[#F5F2FF] px-1.5 py-0.5 font-mono text-[9px] font-bold text-black/55">
                        {report.solana.program === "spl-token-2022" ? "Token-2022" : "SPL"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <span
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-extrabold sm:px-3 sm:text-xs ${style.pill}`}
                  >
                    {style.icon}
                    {style.label}
                  </span>
                  <p className="mt-1 font-mono text-xs font-extrabold text-[#141416]">
                    <AnimatedNumber value={report.score} />/100
                  </p>
                </div>
              </div>

              {/* Animated Score Bar */}
              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F5F2FF]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${report.score}%` }}
                  transition={{ type: "spring", stiffness: 180, damping: 24 }}
                  className={`h-full rounded-full ${style.bar}`}
                />
              </div>

              {/* Price + Live 24h Sparkline */}
              <div className="mt-4 flex items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-2xl font-extrabold tracking-tight text-[#141416]">
                    {fmtPrice(report.token.priceUsd)}
                  </p>
                  {report.token.priceChange24hPct !== null && (
                    <p
                      className={`font-mono text-xs font-bold ${
                        report.token.priceChange24hPct >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {report.token.priceChange24hPct >= 0 ? "+" : ""}
                      {report.token.priceChange24hPct.toFixed(2)}% (24h)
                    </p>
                  )}
                </div>
                <Sparkline
                  data={report.ohlcv24h}
                  positive={(report.token.priceChange24hPct ?? 0) >= 0}
                />
              </div>

              <p className="mt-3.5 text-sm leading-relaxed font-medium text-black/70">
                {report.summary}
              </p>

              {/* Hairline Market Strip */}
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F8F7FC] p-3 sm:grid-cols-4">
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    Liquidity
                  </p>
                  <p className="font-mono text-xs font-extrabold text-[#141416]">
                    {fmtUsd(report.token.totalReserveUsd)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    24h Vol
                  </p>
                  <p className="font-mono text-xs font-extrabold text-[#141416]">
                    {fmtUsd(report.token.volume24hUsd)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    FDV
                  </p>
                  <p className="font-mono text-xs font-extrabold text-[#141416]">
                    {fmtUsd(report.token.fdvUsd)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    Holders
                  </p>
                  <p className="font-mono text-xs font-extrabold text-[#141416]">
                    {report.holders.totalCount
                      ? report.holders.totalCount.toLocaleString()
                      : "N/A"}
                  </p>
                </div>
              </div>

              {/* Action Row */}
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyText("blink", `solana-action:${blinkActionUrl}`)
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#141416] whitespace-nowrap px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-black"
                  >
                    {copied === "blink" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5 text-[#AB9FF2]" />
                    )}
                    {copied === "blink" ? "Blink Copied" : "Copy Blink"}
                  </button>

                  {blinkPreviewPath && (
                    <Link
                      href={blinkPreviewPath}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#AB9FF2] whitespace-nowrap px-3.5 py-2.5 text-xs font-bold text-[#141416] transition hover:brightness-95"
                    >
                      Test Blink
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/compare?a=${encodeURIComponent(report.mint)}`}
                    className="inline-flex items-center justify-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-2 text-xs font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
                  >
                    Compare VS
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <a
                    href={`/api/og/${encodeURIComponent(report.mint)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-2 text-xs font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
                  >
                    Score Card
                    <ExternalLink className="h-3 w-3" />
                  </a>
<div className="mt-3 flex flex-wrap items-center gap-2 border-t border-black/5 pt-3">
  <button
    type="button"
    onClick={copyReceipt}
    className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-black"
  >
    {copiedReceipt ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
    {copiedReceipt ? "Copied Receipt" : "Copy Receipt"}
  </button>
  <form onSubmit={launchQuickCompare} className="flex w-full items-center gap-1.5">
    <Scale className="h-3.5 w-3.5 shrink-0 text-[#6B5CE7]" />
    <input
      type="text"
      value={rivalInput}
      onChange={(e) => setRivalInput(e.target.value)}
      placeholder="Rival ticker or mint..."
      className="w-full rounded-full border border-black/10 bg-[#F8F7FC] px-3 py-1 text-xs font-semibold text-[#141416] outline-none focus:border-[#AB9FF2]"
    />
    <button
      type="submit"
      disabled={rivalBusy}
      className="shrink-0 rounded-full bg-[#141416] px-3.5 py-1 text-xs font-extrabold text-white hover:bg-black disabled:opacity-50"
    >
      {rivalBusy ? "..." : "VS"}
    </button>
  </form>
</div>

                  <button
                    type="button"
                    onClick={() =>
                      copyText("link", `${origin}/check/${report.mint}`)
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-2 text-xs font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
                  >
                    {copied === "link" ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copied === "link" ? "Copied" : "Copy Link"}
                  </button>

                  <a
                    href={`https://www.geckoterminal.com/solana/tokens/${report.mint}?utm_source=veto&utm_medium=referral`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-2 text-xs font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
                  >
                    Chart
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </section>

            {/* Telemetry & Slippage */}
            {/* Grounded Should-I-Swap & Why-It-Moved Brief */}
            {(() => {
            const spoof = detectSpoofRisk({
              mint: report.mint,
              symbol: report.token.symbol,
              name: report.token.name,
              liquidityUsd: report.token.totalReserveUsd,
            });
            return spoof.label ? (
              <div className="rounded-3xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-900">
                <p className="font-extrabold">
                  {spoof.label} WARNING · Verify Mint Before Swapping
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-rose-800/90">
                  {spoof.reason}
                </p>
              </div>
            ) : null;
          })()}
          <SwapBriefCard mint={report.mint} symbol={report.token.symbol} />

            <TelemetryCard report={report} />

            {/* Pre-Swap Quote vs CoinGecko Price-Gap Guard */}
            <SwapGuardCard mint={report.mint} symbol={report.token.symbol} />

            {/* LP Lock / Burn & Deployer Audit */}
            <DeployerLpCard mint={report.mint} symbol={report.token.symbol} />

            {/* Segmented Audit / Holders / Receipts */}
            <AuditTabs report={report} />

            {/* Live DEX Trade Tape & Whale Alerts */}
            <LiveTradeTape mint={report.mint} symbol={report.token.symbol} />
          </motion.main>
        )}

        {/* Trending Solana Discovery (Always accessible below) */}
        <section className="mb-8">
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#141416]">
              <Flame className="h-4 w-4 text-[#6B5CE7]" />
              Trending on Solana
            </span>
            <span className="font-mono text-[11px] text-black/45">
              Tap to audit
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {trending.map((t) => (
              <button
                key={t.mint}
                type="button"
                onClick={() => runCheck(t.mint)}
                className="flex items-center justify-between rounded-3xl border border-black/5 bg-white p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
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
                    <p className="font-mono text-[11px] text-black/45">
                      Liq {fmtUsd(t.reserveUsd)}
                    </p>
                  </div>
                </div>
                {t.priceChange24hPct !== null && (
                  <span
                    className={`rounded-full px-2 py-1 font-mono text-[11px] font-bold ${
                      t.priceChange24hPct >= 0
                        ? "bg-emerald-500/12 text-emerald-700"
                        : "bg-rose-500/12 text-rose-700"
                    }`}
                  >
                    {t.priceChange24hPct >= 0 ? "+" : ""}
                    {t.priceChange24hPct.toFixed(1)}%
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Required CoinGecko & GeckoTerminal Attribution */}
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
          · On-chain data by{" "}
          <a
            href="https://www.geckoterminal.com?utm_source=veto&utm_medium=referral"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-[#141416] underline decoration-[#AB9FF2] decoration-2 underline-offset-2"
          >
            GeckoTerminal
          </a>
        </footer>
      </div>
    </div>
  );
}
