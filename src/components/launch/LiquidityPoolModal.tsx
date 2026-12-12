"use client";

import { useState } from "react";
import { X, Copy, Check, ExternalLink, Droplets, Lock } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  mint: string;
  symbol: string;
  name: string;
  network?: string;
}

export function LiquidityPoolModal({
  open,
  onClose,
  mint,
  symbol,
  name,
  network,
}: Props) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copyMint = async () => {
    try {
      await navigator.clipboard.writeText(mint);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const isDevnet = network === "devnet";

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-black/10 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5F2FF] text-[#6B5CE7]">
              <Droplets className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-black text-[#141416]">
                Create Liquidity Pool
              </h3>
              <p className="text-xs font-medium text-black/55">
                {name} (${symbol}) {isDevnet ? "· Devnet" : "· Mainnet"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-1.5 text-black/45 transition hover:bg-black/5 hover:text-black"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1-tap mint copy */}
        <div className="mt-4 rounded-2xl border border-black/10 bg-[#F8F7FC] p-3">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-black/45">
            1. Copy Token Mint Address
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <code className="truncate font-mono text-xs font-bold text-[#141416]">
              {mint}
            </code>
            <button
              type="button"
              onClick={copyMint}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#141416] px-3 py-1 text-[11px] font-extrabold text-white transition hover:bg-black"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        {/* DEX Handoff buttons */}
        <div className="mt-4 space-y-2">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-black/45">
            2. Launch Pool on a Solana DEX
          </div>

          <a
            href="https://meteora.ag/create/dammv2/launch"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-2xl border border-[#6B5CE7]/25 bg-[#F5F2FF] p-3 transition hover:border-[#6B5CE7]"
          >
            <div>
              <div className="flex items-center gap-1.5 text-xs font-black text-[#141416]">
                Meteora DAMM v2 Launch Pool
                <span className="rounded-full bg-[#6B5CE7] px-2 py-0.5 text-[9px] font-extrabold text-white">
                  RECOMMENDED
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-black/60">
                ~0.01 SOL network fee · Built-in permanent LP lock
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-[#6B5CE7]" />
          </a>

          <a
            href="https://raydium.io/liquidity/create-pool/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-2xl border border-black/10 bg-white p-3 transition hover:border-black/30"
          >
            <div>
              <div className="text-xs font-black text-[#141416]">
                Raydium CPMM Pool
              </div>
              <div className="mt-0.5 text-[11px] text-black/60">
                ~0.2 SOL creation fee · Instant Jupiter &amp; DexScreener routing
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-black/45" />
          </a>
        </div>

        {/* Anti-rug LP tip */}
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-500/20 bg-emerald-50/70 p-3 text-[11px] text-emerald-950">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <span className="font-extrabold">Boost your Veto Score:</span> Lock
            or burn your LP tokens after creating the pool. Once live, refresh{" "}
            <code className="font-mono font-bold">/check/{mint.slice(0, 6)}...</code>{" "}
            and Veto will automatically pick up your liquidity depth.
          </div>
        </div>
      </div>
    </div>
  );
}
