"use client";

import { detectSpoofRisk } from "@/lib/spoofDetector";
import { useState, useCallback, useEffect, useRef } from "react";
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
  LogOut,
  RefreshCw,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { VetoNavTabs } from "@/components/VetoNavTabs";
import { AnimatedNumber, ScrollProgressBar } from "@/components/MotionPrimitives";
import ScanLoader from "@/components/scanner/ScanLoader";
import type { WalletHolding } from "@/app/api/wallet/route";
import type { WalletPnlSummary } from "@/lib/walletPnl";
import WalletPnlCard from "@/components/wallet/WalletPnlCard";
import { fetchCloudUserState, pushCloudPatch } from "@/lib/cloudSync";
import { Bookmark, Trash2, Flame, ArrowUpDown } from "lucide-react";
import {
  getTrackedWallets,
  removeTrackedWallet,
  toggleTrackedWallet,
  saveTrackedWallets,
  type SmartMoneyActivityItem,
  type TrackedWalletEntry,
} from "@/lib/trackedWallets";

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
  pnl?: WalletPnlSummary | null;
  holdings: WalletHolding[];
};

type FilterTab = "all" | "risk" | "safe" | "dust";

type PubkeyLike = { toString: () => string };

type ConnectResult = { publicKey?: PubkeyLike };

type InjectedProvider = {
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<ConnectResult>;
  disconnect?: () => Promise<void>;
  on?: (event: string, cb: (arg?: unknown) => void) => void;
  off?: (event: string, cb: (arg?: unknown) => void) => void;
  removeListener?: (event: string, cb: (arg?: unknown) => void) => void;
  isConnected?: boolean;
  publicKey?: PubkeyLike | null;
};

type DetectedWallet = {
  id: string;
  name: string;
  provider: InjectedProvider;
};

const SAMPLE_WALLETS = [
  { label: "toly.sol", address: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg" },
  { label: "JUP Vault", address: "JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB" },
];

function detectInjectedWallets(): DetectedWallet[] {
  if (typeof window === "undefined") return [];
  const w = window as unknown as {
    phantom?: { solana?: InjectedProvider };
    solflare?: InjectedProvider;
    backpack?: { solana?: InjectedProvider };
    solana?: InjectedProvider;
  };

  const found: DetectedWallet[] = [];
  const seen = new Set<InjectedProvider>();

  const push = (id: string, name: string, p?: InjectedProvider) => {
    if (p && !seen.has(p)) {
      seen.add(p);
      found.push({ id, name, provider: p });
    }
  };

  push("phantom", "Phantom", w.phantom?.solana);
  push("solflare", "Solflare", w.solflare);
  push("backpack", "Backpack", w.backpack?.solana);
  push("solana", "Solana Wallet", w.solana);
  return found;
}

function fmtUsd(val: number | null): string {
  if (val === null) return "Unpriced";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  if (val > 0) return "<$1";
  return "$0.00";
}

function fmtBal(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  if (val >= 1) return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return val.toFixed(4);
}

function shortAddr(addr: string): string {
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function pluralToken(n: number): string {
  return `${n} ${n === 1 ? "token" : "tokens"}`;
}

export default function WalletXRay({
  initialAddress,
}: {
  initialAddress?: string;
}) {
  const [input, setInput] = useState(initialAddress || "");
  const [report, setReport] = useState<WalletReport | null>(null);
  const [tracked, setTracked] = useState<TrackedWalletEntry[]>([]);
  const [sortBy, setSortBy] = useState<"pnl" | "winRate">("pnl");
  const [batchRefreshing, setBatchRefreshing] = useState(false);
  const [activityFeed, setActivityFeed] = useState<SmartMoneyActivityItem[]>([]);

  const refreshAllTracked = async (listToRefresh: TrackedWalletEntry[]) => {
    if (listToRefresh.length === 0) return;
    setBatchRefreshing(true);
    try {
      const settled = await Promise.all(
        listToRefresh.map(async (w) => {
          try {
            const res = await fetch(`/api/wallet?address=${encodeURIComponent(w.address)}`);
            if (!res.ok) return { entry: w, moves: [] as SmartMoneyActivityItem[] };
            const data = await res.json();
            const nextEntry: TrackedWalletEntry = {
              ...w,
              netPnlUsd: typeof data?.pnl?.netPnlUsd === "number" ? data.pnl.netPnlUsd : w.netPnlUsd,
              winRatePct: typeof data?.pnl?.winRatePct === "number" ? data.pnl.winRatePct : w.winRatePct,
              tier: data?.pnl?.tier ?? w.tier,
              lastRefreshedAt: Date.now(),
            };
            const rawTokens = Array.isArray(data?.pnl?.tokens) ? data.pnl.tokens : Array.isArray(data?.pnl?.topTokens) ? data.pnl.topTokens : [];
            const moves: SmartMoneyActivityItem[] = rawTokens.slice(0, 2).map((t: Record<string, unknown>, idx: number) => {
              const sym = String(t.symbol || t.ticker || "TOKEN");
              const mintVal = typeof t.mint === "string" ? t.mint : null;
              const buys = Number(t.buys || t.buyCount || 0);
              const sells = Number(t.sells || t.sellCount || 0);
              const pnlVal = typeof t.pnlUsd === "number" ? t.pnlUsd : typeof t.netPnlUsd === "number" ? t.netPnlUsd : null;
              const actionLabel = buys > 0 || sells > 0 ? `${buys}B / ${sells}S` : "Active position";
              const pnlLabel = pnlVal !== null ? `${pnlVal >= 0 ? "+" : "-"}${Math.abs(pnlVal) >= 1000 ? `${(Math.abs(pnlVal) / 1000).toFixed(1)}K` : Math.abs(pnlVal).toFixed(0)}` : "Tracked";
              return {
                id: `${w.address}-${sym}-${idx}`,
                address: w.address,
                label: w.label,
                symbol: sym,
                mint: mintVal,
                pnlUsd: pnlVal,
                buys,
                sells,
                tier: nextEntry.tier,
                summary: `${actionLabel} · ${pnlLabel}`,
              };
            });
            return { entry: nextEntry, moves };
          } catch {
            return { entry: w, moves: [] as SmartMoneyActivityItem[] };
          }
        })
      );
      const updatedEntries = settled.map((s) => s.entry);
      saveTrackedWallets(updatedEntries);
      setTracked(updatedEntries);
      setActivityFeed(settled.flatMap((s) => s.moves).slice(0, 8));
    } finally {
      setBatchRefreshing(false);
    }
  };

  const sortedTracked = [...tracked].sort((a, b) => {
    if (sortBy === "winRate") return (b.winRatePct ?? -1) - (a.winRatePct ?? -1);
    return (b.netPnlUsd ?? -Infinity) - (a.netPnlUsd ?? -Infinity);
  });
  useEffect(() => {
    setTracked(getTrackedWallets());
    fetchCloudUserState().then((cloud) => {
      if (!cloud) return;
      if (cloud.trackedWallets.length > 0) {
        setTracked(cloud.trackedWallets);
        try {
          window.localStorage.setItem("veto_tracked_wallets_v1", JSON.stringify(cloud.trackedWallets));
        } catch {}
      }
    });
  }, []);

  useEffect(() => {
    setTracked(getTrackedWallets());
  }, []);
  const [loading, setLoading] = useState(Boolean(initialAddress));
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>("all");

  const [wallets, setWallets] = useState<DetectedWallet[]>([]);
  const [connected, setConnected] = useState<{ name: string; address: string } | null>(null);
  const [walletSheet, setWalletSheet] = useState(false);
  const activeProviderRef = useRef<InjectedProvider | null>(null);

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

  // Detect injected wallets and sync if one is already connected
  useEffect(() => {
    const found = detectInjectedWallets();
    setWallets(found);
    const active = found.find((w) => w.provider.isConnected && w.provider.publicKey);
    if (active && active.provider.publicKey) {
      activeProviderRef.current = active.provider;
      setConnected({
        name: active.name,
        address: active.provider.publicKey.toString(),
      });
    }
  }, []);

  // Listen for account switch or disconnect inside Phantom / Solflare
  useEffect(() => {
    const provider = activeProviderRef.current;
    if (!provider?.on || !connected) return;

    const onAccountChanged = (nextKey?: unknown) => {
      const keyObj = nextKey as PubkeyLike | null | undefined;
      if (keyObj && typeof keyObj.toString === "function") {
        const nextAddr = keyObj.toString();
        setConnected((prev) => (prev ? { ...prev, address: nextAddr } : prev));
        runScan(nextAddr);
      } else {
        setConnected(null);
        activeProviderRef.current = null;
      }
    };

    const onDisconnect = () => {
      setConnected(null);
      activeProviderRef.current = null;
    };

    provider.on("accountChanged", onAccountChanged);
    provider.on("disconnect", onDisconnect);

    return () => {
      const unsub = provider.off || provider.removeListener;
      if (unsub) {
        unsub.call(provider, "accountChanged", onAccountChanged);
        unsub.call(provider, "disconnect", onDisconnect);
      }
    };
  }, [connected, runScan]);

  const connectWith = async (target: DetectedWallet) => {
    setError(null);
    try {
      if (activeProviderRef.current && activeProviderRef.current !== target.provider) {
        await activeProviderRef.current.disconnect?.().catch(() => {});
      }
      const resp = await target.provider.connect();
      const pubkey =
        resp?.publicKey?.toString() || target.provider.publicKey?.toString();
      if (pubkey) {
        activeProviderRef.current = target.provider;
        setConnected({ name: target.name, address: pubkey });
        setWalletSheet(false);
        runScan(pubkey);
      }
    } catch {
      setError(`Connection to ${target.name} was cancelled.`);
    }
  };

  const handleDisconnect = async () => {
    try {
      await activeProviderRef.current?.disconnect?.();
    } catch {}
    activeProviderRef.current = null;
    setConnected(null);
    setWalletSheet(false);
  };

  const handleSwitchWallet = async () => {
    try {
      await activeProviderRef.current?.disconnect?.();
    } catch {}
    activeProviderRef.current = null;
    setConnected(null);
    const fresh = detectInjectedWallets();
    setWallets(fresh);
    setWalletSheet(true);
  };

  const handleWalletButtonClick = () => {
    setError(null);
    const fresh = detectInjectedWallets();
    setWallets(fresh);
    if (connected) {
      setWalletSheet((prev) => !prev);
      return;
    }
    if (fresh.length === 1) {
      connectWith(fresh[0]);
      return;
    }
    setWalletSheet((prev) => !prev);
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

  const currentHref =
    typeof window !== "undefined"
      ? window.location.href
      : "https://mintcheck-solana.vercel.app/wallet";
  const currentOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://mintcheck-solana.vercel.app";

  return (
    <div className="min-h-screen bg-[#F5F2FF] text-[#141416]">
      <ScrollProgressBar />
      <div className="mx-auto flex min-h-screen max-w-xl flex-col px-4 py-5 sm:px-6">
        <header className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-3xl sm:rounded-full border border-black/5 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur-md gap-2">
          <Link href="/" aria-label="Veto home">
            <VetoWordmark />
          </Link>
          <div className="flex items-center gap-0.5 rounded-full bg-[#F5F2FF] p-0.5 text-[10px] font-bold sm:p-1 sm:text-[11px]">
            <Link
              href="/app"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Token
            </Link>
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
            <span className="rounded-full bg-white px-2 py-1 text-[#141416] shadow-xs sm:px-2.5 sm:px-2.5">
              Wallet
            </span>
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

        {tracked.length > 0 && (
          <div className="mb-4 rounded-3xl border border-black/5 bg-white/85 p-3 shadow-2xs">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
                <Bookmark className="h-3 w-3" />
                Tracked Wallets ({tracked.length})
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSortBy((prev) => (prev === "pnl" ? "winRate" : "pnl"))}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#4C3DC9] hover:bg-[#EAE4FF]"
                >
                  <ArrowUpDown className="h-2.5 w-2.5" />
                  {sortBy === "pnl" ? "Sort: PnL" : "Sort: Win Rate"}
                </button>
                <button
                  type="button"
                  disabled={batchRefreshing}
                  onClick={() => refreshAllTracked(tracked)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-2.5 py-0.5 text-[10px] font-extrabold text-white hover:bg-black disabled:opacity-50"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${batchRefreshing ? "animate-spin" : ""}`} />
                  {batchRefreshing ? "Refreshing..." : "Refresh All"}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sortedTracked.map((w) => (
                <div
                  key={w.address}
                  className="inline-flex items-center gap-1 rounded-full border border-black/5 bg-[#F8F7FC] pl-2.5 pr-1.5 py-1 text-[11px] font-bold text-[#141416]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setInput(w.address);
                      runScan(w.address);
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-[#6B5CE7]"
                  >
                    <span className="font-mono">
                      {w.address.slice(0, 4)}..{w.address.slice(-3)}
                    </span>
                    {w.netPnlUsd !== null && (
                      <span
                        className={`font-mono text-[10px] ${
                          w.netPnlUsd >= 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {w.netPnlUsd >= 0 ? "+" : "-"}$
                        {Math.abs(w.netPnlUsd) >= 1000
                          ? `${(Math.abs(w.netPnlUsd) / 1000).toFixed(1)}K`
                          : Math.abs(w.netPnlUsd).toFixed(0)}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    title="Untrack wallet"
                    onClick={() => {
                      const next = removeTrackedWallet(w.address);
                      setTracked(next);
                      void pushCloudPatch({ trackedWallets: next });
                    }}
                    className="rounded-full p-0.5 text-black/35 hover:bg-black/5 hover:text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
        {activityFeed.length > 0 && (
          <div className="mt-2.5 border-t border-black/5 pt-2.5">
            <div className="mb-1.5 flex items-center gap-1 px-1 text-[10px] font-extrabold tracking-wide text-black/45 uppercase">
              <Flame className="h-3 w-3 text-[#6B5CE7]" />
              Smart-Money Token Activity
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activityFeed.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    setInput(act.address);
                    runScan(act.address);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F5F2FF]/80 px-2 py-1 text-[10px] font-bold text-[#141416] hover:bg-[#EAE4FF]"
                >
                  <span className="font-mono text-[#4C3DC9]">{act.label}</span>
                  <span>${act.symbol}</span>
                  <span className="text-black/50">{act.summary}</span>
                </button>
              ))}
            </div>
          </div>
        )}
          </div>
        )}

        {/* Wallet Control Pill + Sample Wallets */}
        <div className="mb-4 flex flex-wrap items-center gap-2 px-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={handleWalletButtonClick}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold shadow-xs transition ${
              connected
                ? "bg-[#141416] text-white hover:bg-black"
                : "bg-[#AB9FF2] text-[#141416] hover:brightness-95"
            }`}
          >
            {connected ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>{connected.name}</span>
                <span className="font-mono text-[11px] text-white/70">
                  {shortAddr(connected.address)}
                </span>
              </>
            ) : (
              <>
                <Wallet className="h-3.5 w-3.5" />
                Connect Wallet
              </>
            )}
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

        {/* Connected / Switch / Mobile Deep-Link Sheet */}
        <AnimatePresence>
          {walletSheet && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mb-5 rounded-3xl border border-black/5 bg-white p-4 shadow-sm"
            >
              {connected ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-extrabold text-[#141416]">
                        Connected to {connected.name}
                      </p>
                      <p className="font-mono text-[11px] text-black/50">
                        {connected.address.slice(0, 8)}...{connected.address.slice(-8)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => runScan(connected.address)}
                      className="rounded-full bg-[#F5F2FF] px-3 py-1 text-[11px] font-bold text-[#6B5CE7] hover:bg-[#EAE4FF]"
                    >
                      Re-scan
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSwitchWallet}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#AB9FF2] px-3.5 py-2 text-xs font-extrabold text-[#141416] transition hover:brightness-95"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Switch Wallet
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-rose-500/12 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Disconnect
                    </button>
                  </div>

                  <p className="text-[11px] leading-relaxed text-black/50">
                    To switch accounts inside {connected.name}, tap Disconnect
                    above or change your active account in the wallet menu—Veto
                    will auto-scan the new address.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-extrabold text-[#141416]">
                    {wallets.length > 0
                      ? "Select a Solana wallet"
                      : "Open Veto in a mobile wallet browser"}
                  </p>

                  {wallets.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {wallets.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => connectWith(w)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#141416] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-black"
                        >
                          <Wallet className="h-3.5 w-3.5 text-[#AB9FF2]" />
                          {w.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] leading-relaxed text-black/50">
                    {wallets.length > 0
                      ? "Or open Veto in another mobile wallet app, or paste any address above:"
                      : "Mobile Chrome cannot read wallet extensions directly. Launch in Phantom or Solflare, or paste any wallet address above."}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://phantom.app/ul/browse/${encodeURIComponent(
                        currentHref
                      )}?ref=${encodeURIComponent(currentOrigin)}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#AB9FF2]/35 px-3.5 py-2 text-xs font-extrabold text-[#141416] transition hover:bg-[#AB9FF2]/55"
                    >
                      Open in Phantom
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={`https://solflare.com/ul/v1/browse/${encodeURIComponent(
                        currentHref
                      )}?ref=${encodeURIComponent(currentOrigin)}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#F5F2FF] px-3.5 py-2 text-xs font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
                    >
                      Open in Solflare
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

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
            <div className="flex items-center justify-between rounded-3xl border border-black/5 bg-white px-4 py-3 shadow-2xs">
              <span className="font-mono text-xs font-bold text-black/60">
                {report.address.slice(0, 6)}...{report.address.slice(-6)}
              </span>
              <button
                type="button"
                onClick={() =>
                  setTracked(
                    toggleTrackedWallet({
                      address: report.address,
                      label: `${report.address.slice(0, 4)}..${report.address.slice(-4)}`,
                      netPnlUsd: report.pnl?.netPnlUsd ?? null,
                      winRatePct: report.pnl?.winRatePct ?? null,
                      tier: report.pnl?.tier ?? null,
                      trackedAt: Date.now(),
                    })
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  tracked.some((w) => w.address === report.address)
                    ? "bg-[#AB9FF2]/30 text-[#4C3DC9]"
                    : "bg-[#141416] text-white hover:bg-black"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {tracked.some((w) => w.address === report.address)
                  ? "Tracking Wallet"
                  : "Track Wallet"}
              </button>
            </div>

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
                    {pluralToken(report.scannedTokenCount)} audited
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
                    {pluralToken(
                      report.counts.highRiskCount + report.counts.cautionCount
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-black/40 uppercase">
                    Clean
                  </p>
                  <p className="font-mono text-xs font-extrabold text-emerald-700">
                    {pluralToken(report.counts.safeCount)}
                  </p>
                </div>
              </div>
            </section>

            <WalletPnlCard pnl={report.pnl} />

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
                                  {(() => {
                                    const spoof = detectSpoofRisk({
                                      mint: h.mint,
                                      symbol: h.symbol,
                                      liquidityUsd: h.liquidityUsd,
                                      valueUsd: h.valueUsd,
                                    });
                                    return spoof.label ? (
                                      <span
                                        title={spoof.reason || undefined}
                                        className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 font-mono text-[9px] font-extrabold text-rose-700"
                                      >
                                        {spoof.label}
                                      </span>
                                    ) : null;
                                  })()}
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
