"use client";

import Link from "next/link";
import { ConnectBox, usePhantom } from "@phantom/react-sdk";
import { useWalletReady } from "@/components/wallet/VetoWalletProvider";

function AuthCallbackInner() {
  const { isConnected } = usePhantom();

  return (
    <>
      <ConnectBox appName="Veto" />
      {isConnected && (
        <Link
          href="/app"
          className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-[#141416] px-4 py-2.5 text-xs font-bold text-white hover:bg-black"
        >
          Continue to Veto Scanner
        </Link>
      )}
    </>
  );
}

export default function AuthCallbackPage() {
  const ready = useWalletReady();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-[32px] border border-black/5 bg-white p-6 text-center shadow-[0_14px_45px_-18px_rgba(20,20,22,0.12)]">
        <p className="mb-3 text-xs font-extrabold tracking-wide text-[#6B5CE7] uppercase">
          Veto · Phantom Connect
        </p>
        {ready ? (
          <AuthCallbackInner />
        ) : (
          <p className="py-6 text-xs font-medium text-black/50">
            Initializing wallet...
          </p>
        )}
      </div>
    </main>
  );
}
