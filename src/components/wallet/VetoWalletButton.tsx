"use client";

import { useState } from "react";
import Link from "next/link";
import { Wallet, ShieldCheck, Copy, Check, LogOut, X } from "lucide-react";
import {
  useModal,
  useAccounts,
  usePhantom,
  useDisconnect,
  AddressType,
} from "@phantom/react-sdk";

function shortAddr(addr: string) {
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

export default function VetoWalletButton() {
  const { open } = useModal();
  const { isConnected } = usePhantom();
  const accounts = useAccounts();
  const { disconnect, isDisconnecting } = useDisconnect();
  const [menuOpen, setMenuOpen] = useState(false);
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

  return (
    <div className="fixed bottom-5 left-4 z-40">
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
        onClick={() => {
          if (isConnected && address) {
            setMenuOpen((v) => !v);
          } else {
            open();
          }
        }}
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
