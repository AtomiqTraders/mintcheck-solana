"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Copy,
  Check,
  Database,
} from "lucide-react";
import type { SwapBriefPayload } from "@/app/api/brief/route";

export default function SwapBriefCard({
  mint,
  symbol,
}: {
  mint: string;
  symbol: string;
}) {
  const [data, setData] = useState<SwapBriefPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/brief?mint=${encodeURIComponent(mint)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled) setData(json as SwapBriefPayload | null);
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

  const copyBrief = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  const stanceBadge =
    data?.stance === "HOLD_OFF"
      ? {
          cls: "bg-rose-500/15 text-rose-700",
          icon: <ShieldAlert className="h-3 w-3" />,
        }
      : data?.stance === "SIZE_SMALL"
        ? {
            cls: "bg-amber-500/15 text-amber-800",
            icon: <AlertTriangle className="h-3 w-3" />,
          }
        : {
            cls: "bg-emerald-500/15 text-emerald-700",
            icon: <ShieldCheck className="h-3 w-3" />,
          };

  return (
    <section className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Should I Swap? · Why ${symbol} Moved
          </div>
          <p className="mt-0.5 text-[11px] text-black/50">
            Plain-English brief grounded 100% in live onchain receipts
          </p>
        </div>

        {data && (
          <button
            type="button"
            onClick={copyBrief}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1.5 text-[11px] font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-600" />
            ) : (
              <Copy className="h-3 w-3 text-[#6B5CE7]" />
            )}
            {copied ? "Copied" : "Copy Brief"}
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 py-2">
          <div className="h-14 animate-pulse rounded-2xl bg-[#F5F2FF]" />
          <div className="h-10 animate-pulse rounded-2xl bg-[#F5F2FF]" />
          <div className="h-10 animate-pulse rounded-2xl bg-[#F5F2FF]" />
        </div>
      ) : !data ? (
        <p className="py-3 text-xs font-medium text-black/45">
          Live brief unavailable for this token right now.
        </p>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          {/* Why It Moved Callout */}
          <div className="rounded-2xl bg-[#141416] p-4 text-white">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#AB9FF2] uppercase">
                {data.moveDirection === "down" ? (
                  <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
                ) : (
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                )}
                Live Driver
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold ${
                  data.stance === "HOLD_OFF"
                    ? "bg-rose-500/25 text-rose-200"
                    : data.stance === "SIZE_SMALL"
                      ? "bg-amber-500/25 text-amber-200"
                      : "bg-emerald-500/25 text-emerald-200"
                }`}
              >
                {stanceBadge.icon}
                {data.stanceLabel}
              </span>
            </div>
            <p className="text-xs leading-relaxed font-medium text-white/90">
              {data.moveHeadline}
            </p>
          </div>

          {/* 3 Source-Cited Risk Bullets */}
          <div className="space-y-2">
            {data.bullets.map((b) => {
              const dot =
                b.tone === "positive"
                  ? "bg-emerald-500"
                  : b.tone === "caution"
                    ? "bg-amber-500"
                    : "bg-rose-500";
              return (
                <div
                  key={b.label}
                  className="rounded-2xl bg-[#F8F7FC] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#141416]">
                      <span className={`h-2 w-2 rounded-full ${dot}`} />
                      {b.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-mono text-[9px] font-bold text-black/50">
                      <Database className="h-2.5 w-2.5 text-[#6B5CE7]" />
                      {b.source}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-black/70">
                    {b.text}
                  </p>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </section>
  );
}
