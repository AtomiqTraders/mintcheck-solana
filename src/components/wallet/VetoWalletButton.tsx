"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Wallet,
  ShieldCheck,
  Copy,
  Check,
  LogOut,
  X,
  ExternalLink,
  Smartphone,
} from "lucide-react";
import {
  useModal,
  useAccounts,
  usePhantom,
  useDisconnect,
  AddressType,
} from "@phantom/react-sdk";

const HAS_APP_ID = Boolean(process.env.NEXT_PUBLIC_PHANTOM_APP_ID?.trim());

function shortAddr(addr: string) {
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function hasInjectedSolana(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    phantom?: { solana?: unknown };
    solana?: unknown;
    solflare?: unknown;
    backpack?: unknown;
  };
  return Boolean(w.phantom?.solana || w.solana || w.solflare || w.backpack);
}

export default function VetoWalletButton() {
  const { open } = useModal();
  const { isConnected } = usePhantom();
  const accounts = useAccounts();
  const { disconnect, isDisconnecting } = useDisconnect();
  const [menuOpen, setMenuOpen] = useState(false);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const solAccount =
    accounts?.find((a) => a.addressType === AddressType.solana) ||
    accounts?.[0] ||
    null;
  const address = solAccount?.address || null;

  const copyAddr = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  const handleWalletClick = () => {
    if (isConnected && address) {
      setFallbackOpen(false);
      setMenuOpen((v) => !v);
      return;
    }
    if (HAS_APP_ID || hasInjectedSolana()) {
      setFallbackOpen(false);
      open();
    } else {
      setFallbackOpen((v) => !v);
    }
  };

  const phantomBrowseUrl =
    typeof window !== "undefined"
      ? `https://phantom.app/ul/browse/${encodeURIComponent(
          window.location.href
        )}?ref=${encodeURIComponent(window.location.origin)}`
      : "https://phantom.app/download";

  return (
    <div className="fixed bottom-5 left-4 z-40">
      {/* Fallback sheet when no extension is detected (e.g. mobile Chrome) */}
      {!isConnected && fallbackOpen && (
        <div className="mb-2 w-64 rounded-3xl border border-black/10 bg-white p-3.5 shadow-[0_18px_45px_-16px_rgba(20,20,22,0.28)]">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
              Connect Solana Wallet
            </span>
            <button
              type="button"
              onClick={() => setFallbackOpen(false)}
              className="rounded-full p-1 text-black/40 hover:bg-black/5 hover:text-black"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mb-2.5 text-[11px] leading-relaxed text-black/60">
            No browser extension detected here. Open Veto inside Phantom to sign
            transactions on mobile.
          </p>

          <div className="space-y-1.5">
            <a
              href={phantomBrowseUrl}
              className="flex w-full items-center justify-between rounded-2xl bg-[#141416] px-3 py-2 text-xs font-extrabold text-white hover:bg-black"
            >
              <span className="inline-flex items-center gap-2">
                <Smartphone className="h-3.5 w-3.5 text-[#ABA0F2]" />
                Open in Phantom App
              </span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>

            <a
              href="https://phantom.app/download"
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-between rounded-2xl bg-[#F5F2FF] px-3 py-2 text-xs font-bold text-[#4C3DC9] hover:bg-[#EAE4FF]"
            >
              <span>Install Phantom Wallet</span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>

            <button
              type="button"
              onClick={() => {
                setFallbackOpen(false);
                open();
              }}
              className="flex w-full items-center gap-2 rounded-2xl bg-[#F8F7FC] px-3 py-2 text-xs font-bold text-[#141416] hover:bg-black/5"
            >
              <Wallet className="h-3.5 w-3.5 text-[#6B5CE7]" />
              Try Browser Wallet
            </button>
          </div>
        </div>
      )}

      {/* Connected Wallet Menu */}
      {isConnected && address && menuOpen && (
        <div className="mb-2 w-60 rounded-3xl border border-black/10 bg-white p-3 shadow-[0_18px_45px_-16px_rgba(20,20,22,0.28)]">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#141416]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {shortAddr(address)}
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="rounded-full p-1 text-black/40 hover:bg-black/5 hover:text-black"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <Link
              href={`/wallet?address=${encodeURIComponent(address)}`}
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center gap-2 rounded-2xl bg-[#F5F2FF] px-3 py-2 text-xs font-extrabold text-[#4C3DC9] hover:bg-[#EAE4FF]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              X-Ray My Wallet
            </Link>

            <button
              type="button"
              onClick={copyAddr}
              className="flex w-full items-center gap-2 rounded-2xl bg-[#F8F7FC] px-3 py-2 text-xs font-bold text-[#141416] hover:bg-black/5"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-black/50" />
              )}
              {copied ? "Copied Address" : "Copy Address"}
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                open();
              }}
              className="flex w-full items-center gap-2 rounded-2xl bg-[#F8F7FC] px-3 py-2 text-xs font-bold text-[#141416] hover:bg-black/5"
            >
              <Wallet className="h-3.5 w-3.5 text-[#6B5CE7]" />
              Wallet Modal
            </button>

            <button
              type="button"
              disabled={isDisconnecting}
              onClick={async () => {
                await disconnect();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              {isDisconnecting ? "Disconnecting..." : "Disconnect"}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleWalletClick}
        className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-[#141416] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_12px_30px_-10px_rgba(20,20,22,0.4)] transition hover:bg-black"
      >
        <span
          className={`h-2 w-2 rounded-full ${
            isConnected && address ? "bg-emerald-400" : "bg-[#ABA0F2]"
          }`}
        />
        <Wallet className="h-3.5 w-3.5 text-[#ABA0F2]" />
        <span className="font-mono">
          {isConnected && address ? shortAddr(address) : "Wallet"}
        </span>
      </button>
    </div>
  );
}
