"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";

type ActionGetPayload = {
  type?: string;
  icon: string;
  title: string;
  description: string;
  label: string;
  links?: {
    actions?: Array<{
      type?: string;
      label: string;
      href: string;
    }>;
  };
};

type ActionPostPayload = {
  type?: string;
  transaction?: string;
  message?: string;
  error?: string;
};

export default function BlinkPreviewClient({ mint }: { mint: string }) {
  const [payload, setPayload] = useState<ActionGetPayload | null>(null);
  const [headers, setHeaders] = useState<{ version: string; chain: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [account, setAccount] = useState("11111111111111111111111111111111");
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<ActionPostPayload | null>(null);
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const actionUrl = origin
    ? `${origin}/api/actions/check/${encodeURIComponent(mint)}`
    : `/api/actions/check/${encodeURIComponent(mint)}`;
  const blinkUri = `solana-action:${actionUrl}`;

  useEffect(() => {
    let active = true;
    fetch(`/api/actions/check/${encodeURIComponent(mint)}`)
      .then(async (res) => {
        const version = res.headers.get("x-action-version") || "missing";
        const chain = res.headers.get("x-blockchain-ids") || "missing";
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.message || "Failed to load Solana Action metadata.");
        } else {
          setHeaders({ version, chain });
          setPayload(data as ActionGetPayload);
        }
      })
      .catch(() => {
        if (active) setError("Network error fetching Blink endpoint.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mint]);

  const runPostSimulation = async () => {
    setSimLoading(true);
    setSimResult(null);
    try {
      const res = await fetch(`/api/actions/check/${encodeURIComponent(mint)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: account.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSimResult({ error: data.message || "POST transaction failed." });
      } else {
        setSimResult(data as ActionPostPayload);
      }
    } catch {
      setSimResult({ error: "Network error calling Action POST." });
    } finally {
      setSimLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(blinkUri);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  const buttonLabel =
    payload?.links?.actions?.[0]?.label || payload?.label || "Attest Onchain";

  return (
    <div className="min-h-screen bg-[#F5F2FF] px-4 py-6 text-[#141416] sm:px-6">
      <div className="mx-auto max-w-lg">
        {/* Top Bar */}
        <header className="mb-6 flex items-center justify-between rounded-full border border-black/5 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur-md">
          <Link href="/" aria-label="Veto home">
            <VetoWordmark />
          </Link>
          <Link
            href={`/check/${encodeURIComponent(mint)}`}
            className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1 text-xs font-bold text-[#141416] transition hover:bg-[#EAE4FF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Full Audit
          </Link>
        </header>

        <div className="mb-4 flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-tight text-[#6B5CE7] uppercase">
            <Zap className="h-3.5 w-3.5" />
            Live Solana Blink Preview
          </span>
          {headers && (
            <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
              Spec v{headers.version}
            </span>
          )}
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-[32px] bg-white p-10 shadow-sm">
            <Loader2 className="h-5 w-5 animate-spin text-[#6B5CE7]" />
            <span className="text-sm font-bold">Fetching live Action GET...</span>
          </div>
        )}

        {error && (
          <div className="rounded-3xl bg-rose-500/10 p-4 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {payload && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 24 }}
            className="space-y-4"
          >
            {/* Rendered Solana Blink Card */}
            <div className="overflow-hidden rounded-[32px] border border-black/10 bg-[#141416] text-white shadow-[0_24px_70px_-20px_rgba(20,20,22,0.35)]">
              <div className="flex items-center justify-center bg-gradient-to-b from-[#231F36] to-[#141416] p-8">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={payload.icon}
                  alt={payload.title}
                  className="h-28 w-28 rounded-3xl border border-white/10 bg-black/30 object-cover shadow-2xl"
                />
              </div>

              <div className="p-6 pt-2">
                <p className="font-mono text-[11px] text-[#AB9FF2]">
                  {origin.replace(/^https?:\/\//, "") || "mintcheck-solana.vercel.app"}
                </p>
                <h1 className="mt-1 text-lg font-extrabold tracking-tight text-white">
                  {payload.title}
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-white/70">
                  {payload.description}
                </p>

                {/* Signer Public Key Input for Live POST Test */}
                <div className="mt-5">
                  <label className="mb-1.5 block font-mono text-[10px] text-white/50 uppercase">
                    Test Signer Pubkey (POST &#123; account &#125;)
                  </label>
                  <input
                    type="text"
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="w-full rounded-2xl border border-white/15 bg-white/5 px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#AB9FF2]"
                  />
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={simLoading}
                  onClick={runPostSimulation}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#AB9FF2] py-3.5 text-xs font-extrabold text-[#141416] transition hover:brightness-95 disabled:opacity-60"
                >
                  {simLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Zap className="h-4 w-4" />
                  )}
                  {simLoading ? "Building Memo Transaction..." : buttonLabel}
                </motion.button>

                {simResult && (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 text-xs">
                    {simResult.error ? (
                      <p className="font-semibold text-rose-400">{simResult.error}</p>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" />
                          Unsigned Memo Transaction Ready
                        </div>
                        <p className="mt-1 text-[11px] text-white/75">
                          {simResult.message}
                        </p>
                        <p className="mt-2 break-all rounded-xl bg-black/40 p-2 font-mono text-[10px] text-white/55">
                          base64: {simResult.transaction?.slice(0, 110)}...
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Action Spec & External Validator Strip */}
            <div className="rounded-[28px] border border-black/5 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#141416]">
                  Solana Action URI
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1 text-[11px] font-bold text-[#141416] hover:bg-[#EAE4FF]"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copied ? "Copied" : "Copy URI"}
                </button>
              </div>
              <p className="break-all rounded-2xl bg-[#F8F7FC] p-3 font-mono text-[10px] text-black/65">
                {blinkUri}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-black/45">
                  Chain: solana:mainnet
                </span>
                <a
                  href="https://builderz.dev/tools/solana-actions-inspector"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#6B5CE7] hover:underline"
                >
                  Validate on Builderz Inspector
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
