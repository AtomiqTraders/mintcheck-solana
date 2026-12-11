"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Lock, Unlock, ExternalLink } from "lucide-react";
import type { MintCheckReport } from "@/lib/types";

type TabId = "audit" | "holders" | "receipts";

function shortAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function fmtUsd(val: number | null): string {
  if (val === null) return "";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

export default function AuditTabs({ report }: { report: MintCheckReport }) {
  const [tab, setTab] = useState<TabId>("audit");
  const [tabDir, setTabDir] = useState<number>(1);
  const tabOrder: TabId[] = ["audit", "holders", "receipts"];
  const switchTab = (next: TabId) => {
    if (next === tab) return;
    setTabDir(tabOrder.indexOf(next) > tabOrder.indexOf(tab) ? 1 : -1);
    setTab(next);
  };
  const [bundleWallets, setBundleWallets] = useState<string[]>([]);
  const [sniperWallets, setSniperWallets] = useState<string[]>([]);
  const [walletTags, setWalletTags] = useState<
    Record<string, { isFresh: boolean; isCreator: boolean; txCount: number | null }>
  >({});

  useEffect(() => {
    if (tab !== "holders" || report.holders.list.length === 0) return;
    const addrs = report.holders.list
      .slice(0, 10)
      .filter((h) => !h.isLiquidityOrBurn)
      .map((h) => h.address);
    if (addrs.length === 0) return;
    let active = true;
    fetch("/api/wallet-tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mint: report.mint, addresses: addrs }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.tags) setWalletTags(json.tags);
      })
      .catch(() => {});
    fetch(`/api/security?mint=${encodeURIComponent(report.mint)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.bundle) return;
        setBundleWallets(Array.isArray(json.bundle.bundleWallets) ? json.bundle.bundleWallets : []);
        setSniperWallets(Array.isArray(json.bundle.sniperWallets) ? json.bundle.sniperWallets : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab, report.mint, report.holders.list]);

  const tabs: { id: TabId; label: string }[] = [
    { id: "audit", label: `Audit (${report.checks.length})` },
    { id: "holders", label: `Holders (${report.holders.list.length})` },
    { id: "receipts", label: `Receipts (${report.citations.length})` },
  ];

  return (
    <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
      {/* Spring Pill Switcher */}
      <div className="mb-5 flex rounded-full bg-[#F5F2FF] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchTab(t.id)}
            className={`relative flex-1 rounded-full py-2 text-xs font-bold transition ${
              tab === t.id ? "veto-active-tab text-[#141416]" : "text-black/45 hover:text-black"
            }`}
          >
            {tab === t.id && (
              <motion.span
                layoutId="scanner-tab"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="veto-active-pill absolute inset-0 rounded-full bg-white shadow-sm"
              />
            )}
            <span className="relative z-10">{t.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {tab === "audit" && (
          <motion.div
            key="audit"
            initial={{ opacity: 0, x: tabDir * 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tabDir * -18 }}
            transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
            className="divide-y divide-black/5"
          >
            {report.checks.map((c, i) => {
              const pill =
                c.status === "pass"
                  ? "bg-emerald-500/12 text-emerald-700"
                  : c.status === "warn"
                    ? "bg-amber-500/15 text-amber-800"
                    : c.status === "fail"
                      ? "bg-rose-500/12 text-rose-700"
                      : "bg-black/5 text-black/65";

              return (
                <motion.div key={c.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.24, delay: i * 0.04 }} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#141416]">
                      {c.id.includes("authority") ? (
                        c.status === "pass" ? (
                          <Lock className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5 text-rose-600" />
                        )
                      ) : null}
                      {c.label}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${pill}`}
                    >
                      {c.value}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-black/60">
                    {c.explanation}
                  </p>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {tab === "holders" && (
          <motion.div
            key="holders"
            initial={{ opacity: 0, x: tabDir * 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tabDir * -18 }}
            transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
            className="divide-y divide-black/5"
          >
            {report.holders.list.length === 0 ? (
              <p className="py-4 text-center text-xs text-black/50">
                Top holder breakdown is not yet indexed for this token.
              </p>
            ) : (
              report.holders.list.slice(0, 10).map((h) => (
                <div
                  key={`${h.rank}-${h.address}`}
                  className="flex items-center justify-between py-2.5 text-xs first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 font-mono text-[11px] text-black/40">
                      #{h.rank}
                    </span>
                    <a
                      href={`https://solscan.io/account/${h.address}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono font-semibold text-[#141416] hover:text-[#6B5CE7]"
                    >
                      {shortAddr(h.address)}
                      <ExternalLink className="h-3 w-3 opacity-40" />
                    </a>
                    {h.isLiquidityOrBurn ? (
                      <span className="rounded-full bg-[#AB9FF2]/30 px-2 py-0.5 text-[10px] font-bold text-[#4C3DC9]">
                        {h.label || "LP"}
                      </span>
                    ) : h.label ? (
                      <span className="rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-semibold text-black/65">
                        {h.label}
                      </span>
                    ) : null}
                    {!h.isLiquidityOrBurn && walletTags[h.address]?.isCreator && (
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 font-mono text-[9px] font-extrabold text-rose-700">
                        CREATOR
                      </span>
                    )}
                    {!h.isLiquidityOrBurn && bundleWallets.includes(h.address) && (
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 font-mono text-[9px] font-extrabold text-rose-700">
                        BUNDLE
                      </span>
                    )}
                    {!h.isLiquidityOrBurn && sniperWallets.includes(h.address) && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[9px] font-extrabold text-amber-800">
                        SNIPER
                      </span>
                    )}
                    {!h.isLiquidityOrBurn && walletTags[h.address]?.isFresh && (
                      <span
                        title={
                          walletTags[h.address]?.txCount !== null
                            ? `${walletTags[h.address].txCount} recent on-chain txs`
                            : "Freshly funded wallet"
                        }
                        className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[9px] font-extrabold text-amber-800"
                      >
                        FRESH
                      </span>
                    )}
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold text-[#141416]">
                      {h.percentage.toFixed(2)}%
                    </span>
                    {h.valueUsd !== null && (
                      <span className="ml-2 text-[11px] text-black/45">
                        {fmtUsd(h.valueUsd)}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </motion.div>
        )}

        {tab === "receipts" && (
          <motion.div
            key="receipts"
            initial={{ opacity: 0, x: tabDir * 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tabDir * -18 }}
            transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
            className="space-y-2.5"
          >
            {report.citations.map((cit) => (
              <div
                key={cit.label}
                className="rounded-2xl bg-[#F8F7FC] p-3 text-[11px]"
              >
                <p className="font-bold text-[#141416]">{cit.label}</p>
                <p className="mt-0.5 break-all font-mono text-black/60">
                  {cit.endpoint}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-black/40">
                  UTC: {cit.fetchedAt}
                </p>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
