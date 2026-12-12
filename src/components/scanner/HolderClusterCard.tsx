"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  AlertTriangle,
  Users,
  RefreshCw,
  ExternalLink,
  Wallet,
} from "lucide-react";
import type { ClusterAuditResult } from "@/app/api/cluster/[mint]/route";

function shortAddr(addr: string) {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 5)}...${addr.slice(-4)}`;
}

function HolderClusterCardInner({ mint }: { mint: string }) {
  const searchParams = useSearchParams();
  const network = searchParams?.get("network") === "devnet" ? "devnet" : "mainnet";

  const [data, setData] = useState<ClusterAuditResult | null>(null);
  const [loading, setLoading] = useState(true);

  const runScan = useCallback(async () => {
    if (!mint) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/cluster/${encodeURIComponent(mint)}?network=${network}`
      );
      if (res.ok) {
        const json = (await res.json()) as ClusterAuditResult;
        setData(json);
      }
    } catch {
      // ignore transient RPC failures
    } finally {
      setLoading(false);
    }
  }, [mint, network]);

  useEffect(() => {
    runScan();
  }, [runScan]);

  const badgeStyle =
    data?.riskLevel === "CLEAN"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : data?.riskLevel === "BUNDLED"
        ? "bg-red-50 text-red-700 border-red-200"
        : "bg-amber-50 text-amber-800 border-amber-200";

  const solscanQuery = network === "devnet" ? "?cluster=devnet" : "";

  return (
    <section className="mx-auto mt-4 w-full max-w-5xl px-3 sm:px-4">
      <div className="rounded-3xl border border-black/10 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F5F2FF] text-[#6B5CE7]">
              <Users className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#141416]">
                Dev Wallet &amp; Holder Cluster Check
              </h2>
              <p className="text-[11px] font-medium text-black/55">
                On-chain deployer balance &amp; shared funding source analysis
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {data && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-black ${badgeStyle}`}
              >
                {data.riskLevel === "CLEAN" ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {data.riskLevel}
              </span>
            )}
            <button
              type="button"
              onClick={runScan}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-[#F8F7FC] px-3 py-1 text-[11px] font-extrabold text-[#141416] transition hover:border-[#6B5CE7] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Scanning..." : "Re-scan"}
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl bg-[#F8F7FC]"
              />
            ))}
          </div>
        ) : data ? (
          <>
            <p className="mt-3 text-xs font-medium text-black/70">{data.summary}</p>

            {/* Key Metrics */}
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-2xl border border-black/10 bg-[#F8F7FC] p-3">
                <div className="flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-black/45 uppercase">
                  <Wallet className="h-3 w-3" />
                  Deployer Wallet
                </div>
                {data.devWallet ? (
                  <a
                    href={`https://solscan.io/account/${data.devWallet}${solscanQuery}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-bold text-[#6B5CE7] hover:underline"
                  >
                    {shortAddr(data.devWallet)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <div className="mt-1 text-xs font-bold text-black/50">
                    Unavailable
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-black/10 bg-[#F8F7FC] p-3">
                <div className="text-[10px] font-extrabold tracking-wider text-black/45 uppercase">
                  Dev Holding
                </div>
                <div className="mt-1 text-base font-black text-[#141416]">
                  {data.devHoldingPct !== null ? `${data.devHoldingPct}%` : "N/A"}
                </div>
              </div>

              <div className="rounded-2xl border border-black/10 bg-[#F8F7FC] p-3">
                <div className="text-[10px] font-extrabold tracking-wider text-black/45 uppercase">
                  Top {data.checkedHolders || 10} Holders
                </div>
                <div className="mt-1 text-base font-black text-[#141416]">
                  {data.top10Pct}%
                </div>
              </div>
            </div>

            {/* Detected Clusters */}
            <div className="mt-3">
              {data.clusters.length === 0 ? (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  No shared funding clusters detected among top holder wallets.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[10px] font-extrabold tracking-wider text-black/45 uppercase">
                    Detected Funding Clusters ({data.clusters.length})
                  </div>
                  {data.clusters.map((cluster) => (
                    <div
                      key={cluster.funder}
                      className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-[#141416]">
                            Funder:
                          </span>
                          <a
                            href={`https://solscan.io/account/${cluster.funder}${solscanQuery}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#6B5CE7] hover:underline"
                          >
                            {shortAddr(cluster.funder)}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          {cluster.isDev && (
                            <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                              FUNDED BY DEV
                            </span>
                          )}
                        </div>
                        <span className="font-black text-amber-950">
                          {cluster.wallets.length} wallet
                          {cluster.wallets.length > 1 ? "s" : ""} ·{" "}
                          {cluster.combinedPct}% supply
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {cluster.wallets.map((w) => (
                          <a
                            key={w.owner}
                            href={`https://solscan.io/account/${w.owner}${solscanQuery}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#141416] hover:border-[#6B5CE7]"
                          >
                            {shortAddr(w.owner)} ({w.pct}%)
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

export function HolderClusterCard({ mint }: { mint: string }) {
  return (
    <Suspense fallback={null}>
      <HolderClusterCardInner mint={mint} />
    </Suspense>
  );
}
