"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Flame,
  Lock,
  Unlock,
  UserCheck,
  AlertTriangle,
  ArrowUpRight,
  FileCode2,
} from "lucide-react";
import type { SecurityAuditPayload } from "@/app/api/security/route";

function fmtSignedUsd(v: number): string {
  const abs = Math.abs(v);
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

export default function DeployerLpCard({
  mint,
  symbol,
}: {
  mint: string;
  symbol: string;
}) {
  const [data, setData] = useState<SecurityAuditPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/security?mint=${encodeURIComponent(mint)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled) setData(json as SecurityAuditPayload | null);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mint]);

  const lpBadge =
    data?.lp.status === "BURNED"
      ? {
          cls: "bg-emerald-500/15 text-emerald-700",
          label:
            data.lp.burnedPct !== null
              ? `${data.lp.burnedPct.toFixed(0)}% Burned`
              : "LP Burned",
          icon: <Flame className="h-3 w-3" />,
        }
      : data?.lp.status === "PROGRAM_LOCKED"
        ? {
            cls: "bg-emerald-500/15 text-emerald-700",
            label: "Program Locked",
            icon: <Lock className="h-3 w-3" />,
          }
        : data?.lp.status === "CONCENTRATED"
          ? {
              cls: "bg-[#AB9FF2]/25 text-[#4C3DC9]",
              label: "CLMM / NFT LP",
              icon: <Lock className="h-3 w-3" />,
            }
          : data?.lp.status === "UNLOCKED"
            ? {
                cls: "bg-rose-500/15 text-rose-700",
                label: "LP Unlocked",
                icon: <Unlock className="h-3 w-3" />,
              }
            : {
                cls: "bg-black/8 text-black/55",
                label: "Pool Checked",
                icon: <Lock className="h-3 w-3" />,
              };

  const depBadge =
    data?.deployer.status === "HOLDING_HEAVY"
      ? {
          cls: "bg-rose-500/15 text-rose-700",
          label: `Holds ${data.deployer.supplyPct?.toFixed(1)}%`,
        }
      : data?.deployer.status === "HOLDING_LIGHT"
        ? {
            cls: "bg-amber-500/15 text-amber-800",
            label:
              data.deployer.supplyPct !== null && data.deployer.supplyPct >= 0.01
                ? `Holds ${data.deployer.supplyPct.toFixed(2)}%`
                : "Holds <0.01%",
          }
        : data?.deployer.status === "EXITED"
          ? {
              cls: "bg-emerald-500/15 text-emerald-700",
              label: "0% Held (Exited)",
            }
          : {
              cls: "bg-black/8 text-black/55",
              label: "Not Indexed",
            };

  return (
    <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Lock className="h-3.5 w-3.5" />
            LP Lock &amp; Deployer Audit
          </div>
          <p className="mt-0.5 text-[11px] text-black/50">
            Direct Solana RPC pool, Metaplex PDA &amp; creator check
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 py-2">
          <div className="h-14 animate-pulse rounded-2xl bg-[#F5F2FF]" />
          <div className="h-14 animate-pulse rounded-2xl bg-[#F5F2FF]" />
        </div>
      ) : !data ? (
        <p className="py-3 text-xs font-medium text-black/45">
          On-chain LP and deployer details unavailable right now.
        </p>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2.5"
        >
          {/* 1. Primary LP Lock / Burn Status */}
          <div className="rounded-2xl bg-[#F8F7FC] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-extrabold text-black/50 uppercase">
                Liquidity Pool · {data.lp.dexLabel}
              </span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold ${lpBadge.cls}`}
              >
                {lpBadge.icon}
                {lpBadge.label}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-black/70">
              {data.lp.headline}
            </p>
          </div>

          {/* 1b. Launch Bundle & Sniper Scan */}
          {data.bundle && data.bundle.status !== "UNKNOWN" && (
            <div className="rounded-2xl bg-[#F8F7FC] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-extrabold text-black/50 uppercase">
                  Launch Block · Bundle &amp; Sniper Scan
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold ${
                    data.bundle.status === "BUNDLED"
                      ? "bg-rose-500/15 text-rose-700"
                      : data.bundle.status === "SNIPED"
                        ? "bg-amber-500/15 text-amber-800"
                        : data.bundle.status === "CLEAN"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-black/8 text-black/55"
                  }`}
                >
                  {data.bundle.status === "BUNDLED"
                    ? `Bundled (${data.bundle.bundleCount})`
                    : data.bundle.status === "SNIPED"
                      ? `Sniped (${data.bundle.bundleCount + data.bundle.sniperCount})`
                      : data.bundle.status === "CLEAN"
                        ? "Clean Launch"
                        : "Established"}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-black/65">
                {data.bundle.headline}
              </p>
            </div>
          )}

          {/* 2. Metaplex Metadata Mutability */}
          <div className="rounded-2xl bg-[#F8F7FC] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 shrink-0 text-[#6B5CE7]" />
                <div>
                  <p className="text-[10px] font-bold text-black/45 uppercase">
                    On-Chain Metadata
                  </p>
                  <p className="text-xs font-extrabold text-[#141416]">
                    {data.metadata.label}
                  </p>
                </div>
              </div>
              {data.metadata.isMutable !== null ? (
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold ${
                    data.metadata.isMutable
                      ? "bg-amber-500/15 text-amber-800"
                      : "bg-emerald-500/15 text-emerald-700"
                  }`}
                >
                  {data.metadata.isMutable ? "Mutable" : "Immutable"}
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-black/5 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-black/55">
                  Off-PDA
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-black/60">
              {data.metadata.isMutable === true
                ? "Update authority can still change the token name, ticker, or logo."
                : data.metadata.isMutable === false
                  ? "Name, ticker, and logo are permanently locked on-chain."
                  : "Metadata is managed outside standard Metaplex PDA (e.g. Token-2022 extension)."}
            </p>
          </div>

          {/* 3. Creator / Deployer Wallet Inspection */}
          <div className="rounded-2xl bg-[#F8F7FC] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {data.deployer.status === "HOLDING_HEAVY" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                ) : (
                  <UserCheck className="h-4 w-4 shrink-0 text-[#6B5CE7]" />
                )}
                <div>
                  <p className="text-[10px] font-bold text-black/45 uppercase">
                    Deployer / Authority · {data.deployer.source}
                  </p>
                  <p className="font-mono text-xs font-extrabold text-[#141416]">
                    {data.deployer.address
                      ? `${data.deployer.address.slice(0, 6)}...${data.deployer.address.slice(-6)}`
                      : "Renounced / Program Managed"}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold ${depBadge.cls}`}
              >
                {depBadge.label}
              </span>
            </div>

            {data.deployer.address && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold text-black/55">
                  {data.deployer.solBalance !== null && (
                    <span className="rounded-full bg-white px-2 py-0.5">
                      {data.deployer.solBalance.toFixed(2)} SOL
                    </span>
                  )}
                  {data.deployer.history && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        data.deployer.history.status === "SERIAL_LAUNCHER"
                          ? "bg-rose-500/15 text-rose-700"
                          : data.deployer.history.status === "REPEAT_DEPLOYER"
                            ? "bg-amber-500/15 text-amber-800"
                            : "bg-white text-black/60"
                      }`}
                    >
                      {data.deployer.history.label}
                    </span>
                  )}
                  {data.deployer.pnl && (
                    <span
                      className={`rounded-full bg-white px-2 py-0.5 ${
                        data.deployer.pnl.netPnlUsd >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {fmtSignedUsd(data.deployer.pnl.netPnlUsd)} PnL
                    </span>
                  )}
                </div>

                <Link
                  href={`/wallet?address=${encodeURIComponent(data.deployer.address)}`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3 py-1 text-[10px] font-bold text-white transition hover:bg-black"
                >
                  X-Ray ${symbol} Creator
                  <ArrowUpRight className="h-3 w-3 text-[#AB9FF2]" />
                </Link>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </section>
  );
}
