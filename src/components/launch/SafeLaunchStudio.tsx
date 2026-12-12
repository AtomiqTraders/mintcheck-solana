"use client";


import { LiquidityPoolModal } from "@/components/launch/LiquidityPoolModal";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Buffer } from "buffer";
import { PublicKey, Transaction } from "@solana/web3.js";
import { transact } from "@solana-mobile/mobile-wallet-adapter-protocol";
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
  Globe,
  Image as ImageIcon,
  FileText,
  Upload,
  X,
  ChevronDown,
  ChevronUp, Droplets } from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { VetoNavTabs } from "@/components/VetoNavTabs";
import type { CreatorLaunchRecord } from "@/lib/creatorLaunches";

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

function isAndroidBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /android/i.test(navigator.userAgent);
}

function shortAddr(addr: string) {
  return `${addr.slice(0, 5)}...${addr.slice(-5)}`;
}

function normalizeOptionalUrl(
  raw: string,
  kind: "web" | "x" | "tg" | "dc"
): string {
  const v = raw.trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  const clean = v.replace(/^@/, "");
  if (kind === "x") return clean.includes(".") ? `https://${clean}` : `https://x.com/${clean}`;
  if (kind === "tg") return clean.includes(".") ? `https://${clean}` : `https://t.me/${clean}`;
  if (kind === "dc") return clean.includes(".") ? `https://${clean}` : `https://discord.gg/${clean}`;
  return `https://${v}`;
}

async function cropSquareImage(file: File, size = 512): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image file."));
      el.src = url;
    });

    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.88)
    );
    if (blob) return blob;

    const jpgBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9)
    );
    return jpgBlob || file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

type LaunchResult = {
  mintAddress: string;
  ataAddress: string;
  metadataUri: string;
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

const EMBLEM_COLORS = [
  { label: "Phantom Violet", hex: "6B5CE7" },
  { label: "Emerald", hex: "10B981" },
  { label: "Solar Gold", hex: "F59E0B" },
  { label: "Crimson", hex: "F43F5E" },
  { label: "Ocean", hex: "0EA5E9" },
  { label: "Obsidian", hex: "27272A" },
];

const EMBLEM_EMOJIS = ["", "🚀", "🛡️", "🐱", "🐸", "⚡", "🔥", "💎", "🌙"];

export default function SafeLaunchStudio({
  creatorSlot,
  onLaunchSuccess,
}: {
  creatorSlot?: React.ReactNode;
  onLaunchSuccess?: (record: CreatorLaunchRecord) => void;
} = {}) {
  const [network, setNetwork] = useState<"mainnet-beta" | "devnet">("mainnet-beta");
  const [lpOpen, setLpOpen] = useState(false);
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");

  // Gallery upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [emoji, setEmoji] = useState("🛡️");
  const [bgHex, setBgHex] = useState("6B5CE7");

  // Optional socials drawer (collapsed by default)
  const [showSocials, setShowSocials] = useState(false);
  const [website, setWebsite] = useState("");
  const [twitter, setTwitter] = useState("");
  const [telegram, setTelegram] = useState("");
  const [discord, setDiscord] = useState("");

  const [supply, setSupply] = useState("1000000000");
  const [decimals, setDecimals] = useState(6);

  const [walletAddr, setWalletAddr] = useState<string | null>(null);
  const [walletMode, setWalletMode] = useState<"injected" | "mwa" | null>(null);
  const [walletLabel, setWalletLabel] = useState<string>("Wallet");
  const [mwaAuthToken, setMwaAuthToken] = useState<string | null>(null);
  const [mwaAuthChain, setMwaAuthChain] = useState<string | null>(null);
  const [hasInjected, setHasInjected] = useState(false);
  const [canUseMwa, setCanUseMwa] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const [launching, setLaunching] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LaunchResult | null>(null);
  const [copiedMint, setCopiedMint] = useState(false);

  useEffect(() => {
    const found = detectProvider();
    if (found) {
      setHasInjected(true);
      setWalletLabel(found.label);
      const pk = found.provider.publicKey;
      if (pk) {
        setWalletAddr(pk.toBase58 ? pk.toBase58() : pk.toString());
        setWalletMode("injected");
      }
    } else if (isAndroidBrowser()) {
      setCanUseMwa(true);
    }
  }, []);

  const handleGallerySelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploadingImage(true);

    // Show immediate local preview
    const previewUrl = URL.createObjectURL(file);
    setLocalPreview(previewUrl);

    try {
      const squareBlob = await cropSquareImage(file, 512);
      const fd = new FormData();
      fd.append("file", squareBlob, "token-logo.webp");

      const res = await fetch("/api/launch/upload", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Could not upload image.");
      }
      setImageUrl(json.url);
    } catch (err) {
      setImageUrl("");
      setLocalPreview(null);
      setUploadError(
        err instanceof Error ? err.message : "Image upload failed."
      );
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const clearUploadedImage = () => {
    setImageUrl("");
    setLocalPreview(null);
    setUploadError(null);
  };


  const WALLET_SESSION_KEY = "veto_launch_wallet_v1";

  const saveWalletSession = (session: {
    addr: string;
    mode: "injected" | "mwa";
    label: string;
    authToken: string | null;
    authChain: string | null;
    network: "mainnet-beta" | "devnet";
  }) => {
    try {
      window.localStorage.setItem(WALLET_SESSION_KEY, JSON.stringify(session));
    } catch {}
  };

  const clearWalletSession = () => {
    try {
      window.localStorage.removeItem(WALLET_SESSION_KEY);
    } catch {}
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WALLET_SESSION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        addr?: string;
        mode?: "injected" | "mwa";
        label?: string;
        authToken?: string | null;
        authChain?: string | null;
        network?: "mainnet-beta" | "devnet";
      };
      if (saved.network === "devnet" || saved.network === "mainnet-beta") {
        setNetwork(saved.network);
      }
      if (saved.addr && (saved.mode === "injected" || saved.mode === "mwa")) {
        setWalletAddr(saved.addr);
        setWalletMode(saved.mode);
        setWalletLabel(saved.label || (saved.mode === "mwa" ? "Mobile Wallet" : "Wallet"));
        setMwaAuthToken(saved.authToken || null);
        setMwaAuthChain(saved.authChain || null);
      }
    } catch {}
  }, []);

  const connectWallet = async () => {
    setError(null);
    const found = detectProvider();

    if (found) {
      setConnecting(true);
      try {
        const res = await found.provider.connect();
        const pk = res?.publicKey || found.provider.publicKey;
        const addr = pk ? (pk.toBase58 ? pk.toBase58() : pk.toString()) : null;
        if (!addr) throw new Error("Wallet did not return a public key.");
        setWalletAddr(addr);
        setWalletLabel(found.label);
        setWalletMode("injected");
        saveWalletSession({
          addr,
          mode: "injected",
          label: found.label,
          authToken: null,
          authChain: null,
          network,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Wallet connection canceled.");
      } finally {
        setConnecting(false);
      }
      return;
    }

    if (isAndroidBrowser()) {
      setConnecting(true);
      try {
        const chain = network === "devnet" ? "solana:devnet" : "solana:mainnet";
        const auth = await transact(async (wallet) => {
          return wallet.authorize({
            chain,
            identity: {
              name: "Veto",
              uri: window.location.origin,
              icon: "/api/icon/192",
            },
          });
        });
        const firstAcc = auth.accounts?.[0];
        if (!firstAcc?.address) {
          throw new Error("No Solana account returned by mobile wallet.");
        }
        const pubkey = new PublicKey(
          Buffer.from(firstAcc.address, "base64")
        ).toBase58();
        setWalletAddr(pubkey);
        setWalletLabel("Mobile Wallet");
        setWalletMode("mwa");
        setMwaAuthToken(auth.auth_token || null);
        setMwaAuthChain(chain);
        saveWalletSession({
          addr: pubkey,
          mode: "mwa",
          label: "Mobile Wallet",
          authToken: auth.auth_token || null,
          authChain: chain,
          network,
        });
      } catch (e) {
        setError(
          e instanceof Error
            ? `${e.message} (Make sure Phantom or Solflare is installed on this Android device.)`
            : "Could not connect to mobile wallet."
        );
      } finally {
        setConnecting(false);
      }
      return;
    }

    setError(
      "No Solana wallet extension found in this browser. Install Phantom/Solflare on desktop or use Android Chrome / Phantom's mobile browser."
    );
  };

  const disconnectWallet = async () => {
    if (walletMode === "injected") {
      try {
        await detectProvider()?.provider.disconnect?.();
      } catch {}
    }
    setWalletAddr(null);
    setWalletMode(null);
    setMwaAuthToken(null);
    setMwaAuthChain(null);
    clearWalletSession();
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (uploadingImage) {
      setError("Wait a second for your logo upload to finish.");
      return;
    }

    if (!walletAddr || !walletMode) {
      setError("Connect your Solana wallet first to sign the Safe Launch.");
      return;
    }

    setLaunching(true);
    try {
      setStage("Building atomic 7-instruction transaction...");
      const prepRes = await fetch("/api/launch/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payer: walletAddr,
          name: name.trim(),
          symbol: symbol.trim().toUpperCase(),
          description: description.trim(),
          imageUrl: imageUrl.trim(),
          emoji,
          bg: bgHex,
          website: normalizeOptionalUrl(website, "web"),
          twitter: normalizeOptionalUrl(twitter, "x"),
          telegram: normalizeOptionalUrl(telegram, "tg"),
          discord: normalizeOptionalUrl(discord, "dc"),
          supply: supply.replace(/[,_\s]/g, ""),
          decimals,
          network,
        }),
      });
      const prepJson = await prepRes.json();
      if (!prepRes.ok) {
        throw new Error(prepJson.error || "Could not build launch transaction.");
      }

      let signature = "";

      if (walletMode === "mwa") {
        setStage("Approve Safe Launch in your Android wallet sheet...");
        const chain = network === "devnet" ? "solana:devnet" : "solana:mainnet";
        const signedBase64 = await transact(async (wallet) => {
          const identity = {
            name: "Veto",
            uri: window.location.origin,
            icon: "/api/icon/192",
          };
          const reusableToken =
            mwaAuthToken && mwaAuthChain === chain ? mwaAuthToken : undefined;
          let auth;
          try {
            auth = await wallet.authorize({
              chain,
              identity,
              ...(reusableToken ? { auth_token: reusableToken } : {}),
            });
          } catch {
            // Token expired or wrong cluster — re-authorize cleanly on target chain
            auth = await wallet.authorize({ chain, identity });
          }
          const nextToken = auth.auth_token || null;
          setMwaAuthToken(nextToken);
          setMwaAuthChain(chain);
          saveWalletSession({
            addr: walletAddr,
            mode: "mwa",
            label: walletLabel,
            authToken: nextToken,
            authChain: chain,
            network,
          });
          const signedRes = await wallet.signTransactions({
            payloads: [prepJson.txBase64],
          });
          return signedRes.signed_payloads[0];
        });

        setStage(
          `Broadcasting to Solana ${network === "devnet" ? "Devnet" : "Mainnet"}...`
        );
        const bRes = await fetch("/api/launch/broadcast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            signedTxBase64: signedBase64,
            network,
          }),
        });
        const bJson = await bRes.json();
        if (!bRes.ok) {
          throw new Error(bJson.error || "Transaction broadcast failed.");
        }
        signature = bJson.signature;
      } else {
        const found = detectProvider();
        if (!found) throw new Error("Solana wallet provider unavailable.");

        const txBuf = Buffer.from(prepJson.txBase64, "base64");
        const tx = Transaction.from(txBuf);

        if (found.provider.signTransaction) {
          setStage(`Approve Safe Launch in ${walletLabel}...`);
          const signedTx = await found.provider.signTransaction(tx);
          const signedBytes = await Promise.resolve(signedTx.serialize());
          setStage(
            `Broadcasting to Solana ${network === "devnet" ? "Devnet" : "Mainnet"}...`
          );
          const bRes = await fetch("/api/launch/broadcast", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              signedTxBase64: Buffer.from(signedBytes).toString("base64"),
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
      }

      const launched = {
        mintAddress: prepJson.mintAddress,
        ataAddress: prepJson.ataAddress,
        metadataUri: prepJson.metadataUri,
        signature,
        network,
        name: name.trim(),
        symbol: symbol.trim().toUpperCase(),
        supply: supply.replace(/[,_\s]/g, ""),
      };
      setResult(launched);
      onLaunchSuccess?.({
        mintAddress: launched.mintAddress,
        name: launched.name,
        symbol: launched.symbol,
        supply: launched.supply,
        network: launched.network,
        signature: launched.signature,
        createdAt: Date.now(),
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
  const previewSrc = localPreview || imageUrl || null;
  const filledSocialsCount = [website, twitter, telegram, discord].filter((v) =>
    v.trim()
  ).length;

  return (
    <div className="min-h-screen px-4 pt-5 pb-20 sm:px-6">
      <div className="mx-auto max-w-2xl">
        {/* Unified Top Bar */}
        

        {/* Hero */}
        <div className="mb-5">
          <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Atomic Rug-Proof SPL + Metaplex Minter
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#141416]">
            Veto Safe Launch
          </h1>
          <p className="mt-1 text-sm text-black/60">
            Launch a token with a gallery logo, immutable metadata, revoked Mint
            Authority, and disabled Freeze Authority in one atomic transaction.
          </p>
        </div>

        {creatorSlot}

        {/* Network + In-App Wallet Bar */}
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
          ) : hasInjected || canUseMwa ? (
            <button
              type="button"
              disabled={connecting}
              onClick={connectWallet}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-black disabled:opacity-60"
            >
              <Wallet className="h-3.5 w-3.5 text-[#ABA0F2]" />
              {connecting
                ? "Connecting..."
                : hasInjected
                  ? `Connect ${walletLabel}`
                  : "Connect Wallet"}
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
              minted with immutable Metaplex metadata, revoked Mint Authority,
              and disabled Freeze Authority.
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
              
            {/* Veto Verified Launch Certificate Preview + Download */}
            {(() => {
              const certParams = new URLSearchParams({
                name: String(result.name || ""),
                symbol: String(result.symbol || ""),
                mint: String(result.mintAddress || ""),
                supply: Number(result.supply || 0).toLocaleString(),
                network: String(result.network || "mainnet-beta"),
                sig: String(result.signature || ""),
                ...(imageUrl ? { image: imageUrl } : {}),
              });
              const certUrl = `/api/launch/cert?${certParams.toString()}`;
              return (
                <div className="mb-3 space-y-2.5">
                  <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#141416] shadow-sm">
                    <img
                      src={certUrl}
                      alt={`Veto Verified Launch Certificate for $${result.symbol}`}
                      className="block w-full aspect-[1200/630] object-cover"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={`${certUrl}&download=1`}
                      download={`veto-certificate-${String(result.symbol || "token").toLowerCase()}.png`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#141416] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-black"
                    >
                      Download Certificate
                    </a>
                    <button
                      type="button"
                      onClick={() => setLpOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#6B5CE7]/30 bg-[#F5F2FF] px-4 py-2 text-xs font-extrabold text-[#6B5CE7] transition hover:bg-[#6B5CE7] hover:text-white"
                    >
                      <Droplets className="h-3.5 w-3.5" />
                      Add LP
                    </button>
                    <a
                      href={`https://x.com/intent/tweet?text=${encodeURIComponent(
                        `Just launched ${symbol.trim().toUpperCase()} (${name.trim()}) via Veto Safe Launch!\n\nMint Authority: Revoked\nFreeze Authority: Disabled\nImmutable Metadata\n\nLive audit: https://mintcheck-solana.vercel.app/check/${result?.mintAddress || ""}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-black"
                    >
                      <span>𝕏</span>
                      Share Launch
                    </a>
                    <a
                      href={`/check/${encodeURIComponent(String(result.mintAddress || ""))}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#6B5CE7] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#5848D6]"
                    >
                      Open Veto Audit
                    </a>
                  </div>
                </div>
              );
            })()}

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
          {/* Live Token Identity + Gallery Upload Preview */}
          <div className="mb-5 flex items-center gap-4 rounded-2xl bg-[#F8F7FC] p-3.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Tap to pick token image from gallery"
              className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-black/10 text-2xl font-extrabold text-white shadow-sm"
              style={{
                background: previewSrc
                  ? "#141416"
                  : `radial-gradient(circle at 25% 20%, #${bgHex} 0%, #141416 100%)`,
              }}
            >
              {previewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewSrc}
                  alt="Token logo preview"
                  className="h-full w-full object-cover"
                />
              ) : emoji ? (
                <span>{emoji}</span>
              ) : (
                <span className="font-mono text-sm">
                  {(symbol || "VETO").slice(0, 4)}
                </span>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition group-hover:opacity-100">
                <Upload className="h-4 w-4 text-white" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-extrabold text-[#141416]">
                {name.trim() || "Your Token Name"}{" "}
                <span className="font-mono text-xs text-[#6B5CE7]">
                  ${symbol.trim() || "TICKER"}
                </span>
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-black/55">
                {description.trim() ||
                  "Live preview of how your token appears on Phantom, Solscan, and Veto."}
              </p>
            </div>
          </div>

          {/* Core Identity */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
                Token Name *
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
                Ticker Symbol *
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

          {/* Gallery Image Uploader + Emblem Fallback */}
          <div className="mt-4">
            <label className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
              <ImageIcon className="h-3.5 w-3.5" />
              Token Logo (Upload from Gallery or pick an emblem)
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleGallerySelect}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-2xl border border-dashed border-[#6B5CE7]/40 bg-[#F5F2FF]/70 px-4 py-2.5 text-xs font-extrabold text-[#4C3DC9] transition hover:bg-[#EAE4FF] disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadingImage
                  ? "Uploading logo..."
                  : previewSrc
                    ? "Change Image"
                    : "Choose from Gallery"}
              </button>

              {previewSrc && !uploadingImage && (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    <Check className="h-3 w-3" />
                    Image ready
                  </span>
                  <button
                    type="button"
                    onClick={clearUploadedImage}
                    className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-bold text-black/60 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                    Remove
                  </button>
                </>
              )}
            </div>

            {uploadError && (
              <p className="mt-1.5 text-[11px] font-semibold text-rose-600">
                {uploadError}
              </p>
            )}

            {!previewSrc && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F8F7FC] p-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  {EMBLEM_EMOJIS.map((em) => (
                    <button
                      key={em || "txt"}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                        emoji === em
                          ? "bg-[#141416] text-white"
                          : "bg-white text-black/70 hover:bg-black/5"
                      }`}
                    >
                      {em || "Aa"}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {EMBLEM_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      onClick={() => setBgHex(c.hex)}
                      style={{ backgroundColor: `#${c.hex}` }}
                      className={`h-5 w-5 rounded-full transition ${
                        bgHex === c.hex
                          ? "ring-2 ring-[#141416] ring-offset-2"
                          : "opacity-75 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Description (Optional) */}
          <div className="mt-4">
            <label className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
              <FileText className="h-3.5 w-3.5" />
              Description (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={140}
              placeholder="Short pitch for Phantom, Solscan, and DexScreener..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full resize-none rounded-2xl border border-black/10 bg-[#F8F7FC] px-3.5 py-2.5 text-xs font-semibold text-[#141416] outline-none focus:border-[#AB9FF2]"
            />
          </div>

          {/* Supply & Decimals */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-black/50 uppercase">
                Fixed Total Supply *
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

          {/* Collapsible Optional Website & Socials */}
          <div className="mt-4 rounded-2xl border border-black/8 bg-[#F8F7FC]/70 p-3">
            <button
              type="button"
              onClick={() => setShowSocials((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-black/60 uppercase">
                <Globe className="h-3.5 w-3.5 text-[#6B5CE7]" />
                Website &amp; Socials (Optional)
                {filledSocialsCount > 0 && (
                  <span className="rounded-full bg-[#6B5CE7]/15 px-2 py-0.5 text-[10px] text-[#4C3DC9]">
                    {filledSocialsCount} added
                  </span>
                )}
              </span>
              {showSocials ? (
                <ChevronUp className="h-4 w-4 text-black/45" />
              ) : (
                <ChevronDown className="h-4 w-4 text-black/45" />
              )}
            </button>

            {showSocials && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Website (e.g. mycoin.xyz)"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] outline-none focus:border-[#AB9FF2]"
                />
                <input
                  type="text"
                  placeholder="X / Twitter (@handle or URL)"
                  value={twitter}
                  onChange={(e) => setTwitter(e.target.value)}
                  className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] outline-none focus:border-[#AB9FF2]"
                />
                <input
                  type="text"
                  placeholder="Telegram (@group or t.me/...)"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] outline-none focus:border-[#AB9FF2]"
                />
                <input
                  type="text"
                  placeholder="Discord (invite code or URL)"
                  value={discord}
                  onChange={(e) => setDiscord(e.target.value)}
                  className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] outline-none focus:border-[#AB9FF2]"
                />
              </div>
            )}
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
                Immutable Metaplex Metadata PDA
              </div>
              <div className="flex items-center gap-2 font-bold text-[#141416]">
                <Rocket className="h-4 w-4 shrink-0 text-emerald-600" />
                Zero Platform Fee (Rent Only ~0.01 SOL)
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-500/10 p-3 text-xs font-semibold text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#6B5CE7]/20 bg-[#F5F2FF]/80 p-3 text-xs text-[#141416]">
            <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[#6B5CE7]" />
            <div>
              <span className="font-extrabold">Liquidity (LP) can be added right after launch.</span>{" "}
              <span className="text-black/65">
                First mint your rug-proof token here—once deployed, use the{" "}
                <strong className="text-[#141416]">Add LP</strong> button on your launch card or the{" "}
                <strong className="text-[#141416]">Coins</strong> tab to create a Raydium or Meteora pool.
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={launching || uploadingImage}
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
              : "Mainnet mode deploys a real SPL token with immutable metadata. Only Solana network rent (~0.01 SOL) is charged."}
          </p>
        </form>
      </div>
    
      <LiquidityPoolModal
        open={lpOpen}
        onClose={() => setLpOpen(false)}
        mint={result?.mintAddress || ""}
        symbol={symbol.trim().toUpperCase()}
        name={name.trim()}
        network={network}
      />
    </div>
  );
}
