"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Transaction } from "@solana/web3.js";
import {
  Rocket,
  ShieldCheck,
  Lock,
  Flame,
  Wallet,
  Check,
  Copy,
  ExternalLink,
  Smartphone,
  Sparkles,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";

type InjectedSolanaProvider = {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: { toBase58?: () => string; toString: () => string } | null;
  connect: () => Promise<{
    publicKey?: { toBase58?: () => string; toString: () => string };
  }>;
  disconnect?: () => Promise<void>;
  signTransaction?: (tx: Transaction) => Promise<Transaction>;
  signAndSendTransaction?: (
    tx: Transaction
  ) => Promise<{ signature: string } | string>;
};

function detectProvider(): {
  provider: InjectedSolanaProvider;
  label: string;
} | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    backpack?: { solana?: InjectedSolanaProvider } & InjectedSolanaProvider;
    solana?: InjectedSolanaProvider;
  };
  if (w.phantom?.solana) return { provider: w.phantom.solana, label: "Phantom" };
  if (w.solflare) return { provider: w.solflare, label: "Solflare" };
  if (w.backpack?.solana)
    return { provider: w.backpack.solana, label: "Backpack" };
  if (w.solana) return { provider: w.solana, label: "Solana Wallet" };
  return null;
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function shortAddr(addr: string) {
  return `${addr.slice(0, 5)}...${addr.slice(-5)}`;
}

type LaunchResult = {
  mintAddress: string;
  ataAddress: string;
  signature: string;
  network: "mainnet-beta" | "devnet";
  name: string;
  symbol: string;
  supply: string;
};

const SUPPLY_PRESETS = [
  { label: "1M", value: "1000000" },
  { label: "100M", value: "100000000" },
  { label: "1B (Standard)", value: "1000000000" },
];

export default function SafeLaunchStudio() {
  const [network, setNetwork] = useState<"mainnet-beta" | "devnet">("mainnet-beta");
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supply, setSupply] = useState("1000000000");
  const [decimals, setDecimals] = useState(6);

  const [walletAddr, setWalletAddr] = useState<string | null>(null);
  const [walletLabel, setWalletLabel] = useState<string>("Wallet");
  const [hasProvider, setHasProvider] = useState<boolean>(false);
  const [connecting, setConnecting] = useState(false);

  const [launching, setLaunching] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LaunchResult | null>(null);
  const [copiedMint, setCopiedMint] = useState(false);

  useEffect(() => {
    const found = detectProvider();
    if (found) {
      setHasProvider(true);
      setWalletLabel(found.label);
      const pk = found.provider.publicKey;
      if (pk) {
        setWalletAddr(pk.toBase58 ? pk.toBase58() : pk.toString());
      }
    }
  }, []);

  const connectWallet = async () => {
    setError(null);
    const found = detectProvider();
    if (!found) {
      setError(
        "No Solana wallet extension detected in this browser. Open this page inside Phantom's in-app browser on mobile or install Phantom on desktop."
      );
      return;
    }
    setConnecting(true);
    try {
      const res = await found.provider.connect();
      const pk = res?.publicKey || found.provider.publicKey;
      const addr = pk ? (pk.toBase58 ? pk.toBase58() : pk.toString()) : null;
      if (!addr) throw new Error("Wallet did not return a public key.");
      setWalletAddr(addr);
      setWalletLabel(found.label);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Wallet connection canceled.");
    } finally {
      setConnecting(false);
    }
  };

  const disconnectWallet = async () => {
    const found = detectProvider();
    try {
      await found?.provider.disconnect?.();
    } catch {}
    setWalletAddr(null);
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!walletAddr) {
      setError("Connect your Solana wallet first to sign the Safe Launch.");
      return;
    }
    const found = detectProvider();
    if (!found) {
      setError("Solana wallet provider unavailable.");
      return;
    }

    setLaunching(true);
    try {
      setStage("Building atomic 6-instruction transaction...");
      const prepRes = await fetch("/api/launch/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payer: walletAddr,
          name: name.trim(),
          symbol: symbol.trim().toUpperCase(),
          supply: supply.replace(/[,_\s]/g, ""),
          decimals,
          network,
        }),
      });
      const prepJson = await prepRes.json();
      if (!prepRes.ok) {
        throw new Error(prepJson.error || "Could not build launch transaction.");
      }

      const txBytes = base64ToUint8Array(prepJson.txBase64);
      const tx = Transaction.from(txBytes);

      let signature = "";
      if (found.provider.signTransaction) {
        setStage(`Approve Safe Launch in ${walletLabel}...`);
        const signedTx = await found.provider.signTransaction(tx);
        const signedBytes = await Promise.resolve(signedTx.serialize());
        setStage(`Broadcasting to Solana ${network === "devnet" ? "Devnet" : "Mainnet"}...`);
        const bRes = await fetch("/api/launch/broadcast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            signedTxBase64: uint8ArrayToBase64(new Uint8Array(signedBytes)),
            network,
          }),
        });
        const bJson = await bRes.json();
        if (!bRes.ok) {
          throw new Error(bJson.error || "Transaction broadcast failed.");
        }
        signature = bJson.signature;
      } else if (found.provider.signAndSendTransaction) {
        setStage(`Sign & send Safe Launch in ${walletLabel}...`);
        const sent = await found.provider.signAndSendTransaction(tx);
        signature = typeof sent === "string" ? sent : sent.signature;
      } else {
        throw new Error("Connected wallet does not support transaction signing.");
      }

      setResult({
        mintAddress: prepJson.mintAddress,
        ataAddress: prepJson.ataAddress,
        signature,
        network,
        name: name.trim(),
        symbol: symbol.trim().toUpperCase(),
        supply: supply.replace(/[,_\s]/g, ""),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Safe Launch failed or was rejected."
      );
    } finally {
      setLaunching(false);
      setStage(null);
    }
  };

  const phantomBrowseUrl =
    typeof window !== "undefined"
      ? `https://phantom.app/ul/browse/${encodeURIComponent(
          window.location.href
        )}?ref=${encodeURIComponent(window.location.origin)}`
      : "https://phantom.app/download";

  const copyMint = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.mintAddress);
      setCopiedMint(true);
      setTimeout(() => setCopiedMint(false), 1600);
    } catch {}
  };

  const clusterQuery = result?.network === "devnet" ? "?cluster=devnet" : "";

  return (
    <div className="min-h-screen px-4 pt-5 pb-20 sm:px-6">
      <div className="mx-auto max-w-2xl">
        {/* Unified Top Bar */}
        <header className="mb-6 flex items-center justify-between gap-2 rounded-full border border-black/5 bg-white/90 px-3 py-2 shadow-[0_8px_30px_-14px_rgba(20,20,22,0.12)] backdrop-blur-md">
          <Link href="/" className="shrink-0 pl-1">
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
            <Link
              href="/wallet"
              className="rounded-full px-1.5 py-1 text-black/55 transition hover:text-[#141416] sm:px-2.5"
            >
              Wallet
            </Link>
            <span className="rounded-full bg-white px-2 py-1 text-[#141416] shadow-xs sm:px-2.5">
              Launch
            </span>
          </div>
        </header>

        {/* Hero */}
        <div className="mb-5">
          <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Atomic Rug-Proof SPL Minter
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#141416]">
            Veto Safe Launch
          </h1>
          <p className="mt-1 text-sm text-black/60">
            Mint a fixed-supply Solana token where Mint Authority is revoked and
            Freeze Authority is never enabled—all inside one atomic transaction.
          </p>
        </div>

        {/* Network + Wallet Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-black/5 bg-white p-3.5 shadow-[0_12px_36px_-18px_rgba(20,20,22,0.12)]">
          <div className="flex rounded-full bg-[#F5F2FF] p-1 text-[11px] font-extrabold">
            <button
              type="button"
              onClick={() => setNetwork("mainnet-beta")}
              className={`rounded-full px-3 py-1 transition ${
                network === "mainnet-beta"
                  ? "bg-[#141416] text-white"
                  : "text-black/55 hover:text-[#141416]"
              }`}
            >
              Mainnet
            </button>
            <button
              type="button"
              onClick={() => setNetwork("devnet")}
              className={`rounded-full px-3 py-1 transition ${
                network === "devnet"
                  ? "bg-[#141416] text-white"
                  : "text-black/55 hover:text-[#141416]"
              }`}
            >
              Devnet (Free Test)
            </button>
          </div>

          {walletAddr ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1.5 font-mono text-[11px] font-extrabold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {walletLabel}: {shortAddr(walletAddr)}
              </span>
              <button
                type="button"
                onClick={disconnectWallet}
                className="rounded-full bg-black/5 px-2.5 py-1.5 text-[11px] font-bold text-black/60 hover:bg-black/10"
              >
                Disconnect
              </button>
            </div>
          ) : hasProvider ? (
            <button
              type="button"
              disabled={connecting}
              onClick={connectWallet}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-black disabled:opacity-60"
            >
              <Wallet className="h-3.5 w-3.5 text-[#ABA0F2]" />
              {connecting ? "Connecting..." : `Connect ${walletLabel}`}
            </button>
          ) : (
            <a
              href={phantomBrowseUrl}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-black"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#ABA0F2]" />
              Open in Phantom App
            </a>
          )}
        </div>

        {/* Success Certificate */}
        {result && (
          <section className="mb-5 rounded-[32px] border border-emerald-500/25 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(16,185,129,0.2)] sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                VETO SAFE LAUNCH CONFIRMED
              </span>
              <span className="rounded-full bg-[#F5F2FF] px-2.5 py-1 font-mono text-[10px] font-bold text-[#4C3DC9] uppercase">
                {result.network === "devnet" ? "Devnet" : "Mainnet"}
              </span>
            </div>

            <h2 className="text-xl font-extrabold text-[#141416]">
              {result.name}{" "}
              <span className="font-mono text-sm text-[#6B5CE7]">
                ${result.symbol}
              </span>
            </h2>
            <p className="mt-1 text-xs text-black/60">
              Fixed supply of{" "}
              <strong className="font-mono text-[#141416]">
                {Number(result.supply).toLocaleString()}
              </strong>{" "}
              minted to your wallet. Mint Authority is permanently revoked and
              Freeze Authority was never enabled.
            </p>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-[#F8F7FC] px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-black/40 uppercase">
                  Token Mint Address
                </p>
                <p className="truncate font-mono text-xs font-extrabold text-[#141416]">
                  {result.mintAddress}
                </p>
              </div>
              <button
                type="button"
                onClick={copyMint}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#141416] shadow-xs hover:bg-[#F5F2FF]"
              >
                {copiedMint ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedMint ? "Copied" : "Copy"}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {result.network === "mainnet-beta" && (
                <Link
                  href={`/check/${encodeURIComponent(result.mintAddress)}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#141416] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-black"
                >
                  Open Veto Safety Audit
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
              <a
                href={`https://solscan.io/tx/${encodeURIComponent(
                  result.signature
                )}${clusterQuery}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F5F2FF] px-4 py-2.5 text-xs font-extrabold text-[#4C3DC9] transition hover:bg-[#EAE4FF]"
              >
                View Launch Tx on Solscan
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://raydium.io/liquidity/create-pool/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F8F7FC] px-4 py-2.5 text-xs font-bold text-[#141416] transition hover:bg-black/5"
              >
                Seed Liquidity on Raydium
                <ExternalLink className="h-3.5 w-3.5 opacity-60" />
              </a>
              <a
                href="https://app.meteora.ag/pools/create"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F8F7FC] px-4 py-2.5 text-xs font-bold text-[#141416] transition hover:bg-black/5"
              >
                Seed Liquidity on Meteora
                <ExternalLink className="h-3.5 w-3.5 opacity-60" />
              </a>
            </div>
          </section>
        )}

        {/* Main Launch Form */}
        <form
          onSubmit={handleLaunch}
          className="rounded-[32px] border border-black/5 bg-white p-5 shadow-[0_14px_45px_-18px_rgba(20,20,22,0.1)] sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
                Token Name
              </label>
              <input
                type="text"
                required
                maxLength={32}
                placeholder="e.g. Veto Cat"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-2xl border border-black/10 bg-[#F8F7FC] px-3.5 py-2.5 text-sm font-bold text-[#141416] outline-none focus:border-[#AB9FF2]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
                Ticker Symbol
              </label>
              <input
                type="text"
                required
                maxLength={10}
                placeholder="e.g. VCAT"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                className="w-full rounded-2xl border border-black/10 bg-[#F8F7FC] px-3.5 py-2.5 font-mono text-sm font-extrabold text-[#141416] uppercase outline-none focus:border-[#AB9FF2]"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
                Fixed Total Supply
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={supply}
                onChange={(e) => setSupply(e.target.value.replace(/[^\d]/g, ""))}
                className="w-full rounded-2xl border border-black/10 bg-[#F8F7FC] px-3.5 py-2.5 font-mono text-sm font-extrabold text-[#141416] outline-none focus:border-[#AB9FF2]"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SUPPLY_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setSupply(p.value)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-extrabold transition ${
                      supply === p.value
                        ? "bg-[#141416] text-white"
                        : "bg-[#F5F2FF] text-black/60 hover:text-[#141416]"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
                Decimals
              </label>
              <select
                value={decimals}
                onChange={(e) => setDecimals(Number(e.target.value))}
                className="w-full rounded-2xl border border-black/10 bg-[#F8F7FC] px-3.5 py-2.5 font-mono text-sm font-extrabold text-[#141416] outline-none focus:border-[#AB9FF2]"
              >
                <option value={6}>6 (Standard)</option>
                <option value={9}>9 (SOL-style)</option>
                <option value={0}>0 (Whole units)</option>
              </select>
            </div>
          </div>

          {/* Enforced On-Chain Safety Guarantees */}
          <div className="mt-5 rounded-2xl bg-[#F5F2FF]/80 p-4">
            <p className="mb-2.5 text-[11px] font-extrabold tracking-wide text-[#4C3DC9] uppercase">
              Enforced On-Chain Guarantees (Non-Optional)
            </p>
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2 font-bold text-[#141416]">
                <Flame className="h-4 w-4 shrink-0 text-emerald-600" />
                Mint Authority Revoked Atomically
              </div>
              <div className="flex items-center gap-2 font-bold text-[#141416]">
                <Lock className="h-4 w-4 shrink-0 text-emerald-600" />
                Freeze Authority Disabled (Block 0)
              </div>
              <div className="flex items-center gap-2 font-bold text-[#141416]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                Zero Platform Fee (Rent Only ~0.004 SOL)
              </div>
              <div className="flex items-center gap-2 font-bold text-[#141416]">
                <Rocket className="h-4 w-4 shrink-0 text-emerald-600" />
                On-Chain Veto Launch Memo Stamp
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs font-semibold text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={launching}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#141416] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_12px_30px_-10px_rgba(20,20,22,0.4)] transition hover:bg-black disabled:opacity-60"
          >
            <Rocket className="h-4 w-4 text-[#ABA0F2]" />
            {launching
              ? stage || "Launching..."
              : `Launch Rug-Proof ${symbol ? `$${symbol}` : "Token"} (${
                  network === "devnet" ? "Devnet" : "Mainnet"
                })`}
          </button>

          <p className="mt-3 text-center text-[11px] text-black/45">
            {network === "devnet"
              ? "Devnet mode uses free test SOL. Switch your wallet to Devnet before signing."
              : "Mainnet mode deploys a real SPL token. Only Solana network rent (~0.004 SOL) is charged."}
          </p>
        </form>
      </div>
    </div>
  );
}
