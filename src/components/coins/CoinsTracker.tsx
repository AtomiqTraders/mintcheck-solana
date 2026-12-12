"use client";


import { LiquidityPoolModal } from "@/components/launch/LiquidityPoolModal";
import { EmbedBadgeModal } from "@/components/launch/EmbedBadgeModal";
import type { LaunchMarketStat } from "@/app/api/launches/market/route";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Rocket,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  Pencil,
  Award,
  Globe,
  RefreshCw,
  X,
  Save,
  Droplets , Code2 } from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import { VetoNavTabs } from "@/components/VetoNavTabs";

interface TrackedLaunch {
  mintAddress: string;
  name: string;
  symbol: string;
  supply: string;
  network: "mainnet-beta" | "devnet";
  signature: string;
  creatorUsername: string;
  creatorAvatar: string | null;
  imageUrl: string | null;
  metadataUri: string | null;
  description: string | null;
  website: string | null;
  twitter: string | null;
  telegram: string | null;
  discord: string | null;
  isOwner: boolean;
  createdAt: number;
}

function shortAddr(s: string) {
  if (!s || s.length <= 14) return s;
  return `${s.slice(0, 6)}...${s.slice(-6)}`;
}

export default function CoinsTracker() {
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [netFilter, setNetFilter] = useState<"all" | "mainnet-beta" | "devnet">("all");
  const [launches, setLaunches] = useState<TrackedLaunch[]>([]);
  const [lpCoin, setLpCoin] = useState<{ mint: string; symbol: string; name: string; network?: string } | null>(null);
  const [badgeCoin, setBadgeCoin] = useState<{ mint: string; symbol: string; name: string } | null>(null);
  const [markets, setMarkets] = useState<Record<string, LaunchMarketStat>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedMint, setCopiedMint] = useState<string | null>(null);

  // Edit modal/inline state
  const [editingMint, setEditingMint] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editWebsite, setEditWebsite] = useState("");
  const [editTwitter, setEditTwitter] = useState("");
  const [editTelegram, setEditTelegram] = useState("");
  const [editDiscord, setEditDiscord] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const loadLaunches = async (targetScope = scope, targetNet = netFilter) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (targetScope === "mine") params.set("mine", "1");
      if (targetScope === "all" && targetNet !== "all") {
        params.set("network", targetNet);
      }
      const res = await fetch(`/api/launches?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401 && targetScope === "mine") {
        setLaunches([]);
        setError("Sign in with Discord on the Launch tab to view your own coins.");
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load launches.");
      let rows: TrackedLaunch[] = json.launches || [];
      if (targetScope === "mine" && targetNet !== "all") {
        rows = rows.filter((r) => r.network === targetNet);
      }
      setLaunches(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load coins.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLaunches(scope, netFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, netFilter]);

  const startEdit = (coin: TrackedLaunch) => {
    setEditingMint(coin.mintAddress);
    setEditDesc(coin.description || "");
    setEditWebsite(coin.website || "");
    setEditTwitter(coin.twitter || "");
    setEditTelegram(coin.telegram || "");
    setEditDiscord(coin.discord || "");
    setSaveMsg(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMint) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch("/api/launches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mintAddress: editingMint,
          description: editDesc,
          website: editWebsite,
          twitter: editTwitter,
          telegram: editTelegram,
          discord: editDiscord,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Update failed.");

      setLaunches((prev) =>
        prev.map((item) =>
          item.mintAddress === editingMint ? json.launch : item
        )
      );
      setEditingMint(null);
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  const copyMint = (mint: string) => {
    navigator.clipboard?.writeText(mint).catch(() => {});
    setCopiedMint(mint);
    setTimeout(() => setCopiedMint(null), 1500);
  };

  return (
    <div className="min-h-screen bg-[#F5F2FF] pb-20 text-[#141416]">
      {/* Floating Header Nav */}
      <div className="sticky top-3 z-40 mx-auto max-w-2xl px-3">
        
      </div>

      <main className="mx-auto max-w-2xl px-4 pt-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
              Veto Launch Registry · Mainnet &amp; Devnet
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.04em]">
              Tracked Veto Coins
            </h1>
            <p className="mt-1 text-xs font-medium text-black/60">
              Audit any Mainnet or Devnet Veto launch, download certificates, or
              update your own coin&apos;s socials after launch.
            </p>
          </div>
          <Link
            href="/launch"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-black"
          >
            <Rocket className="h-3.5 w-3.5 text-[#AB9FF2]" />
            New Launch
          </Link>
        </div>

        {/* Scope & Network Filter Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-black/5 bg-white p-2.5 shadow-2xs">
          <div className="flex items-center gap-1 rounded-full bg-[#F5F2FF] p-1 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`rounded-full px-3.5 py-1.5 transition ${
                scope === "all"
                  ? "bg-[#141416] text-white"
                  : "text-black/60 hover:text-[#141416]"
              }`}
            >
              All Veto Coins
            </button>
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`rounded-full px-3.5 py-1.5 transition ${
                scope === "mine"
                  ? "bg-[#141416] text-white"
                  : "text-black/60 hover:text-[#141416]"
              }`}
            >
              My Coins
            </button>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-extrabold">
            {(
              [
                { id: "all", label: "All" },
                { id: "mainnet-beta", label: "Mainnet" },
                { id: "devnet", label: "Devnet" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setNetFilter(f.id)}
                className={`rounded-full px-3 py-1.5 transition ${
                  netFilter === f.id
                    ? "bg-[#6B5CE7] text-white"
                    : "bg-[#F5F2FF] text-black/60 hover:text-[#141416]"
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => loadLaunches(scope, netFilter)}
              title="Refresh"
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F2FF] text-black/60 hover:text-[#141416]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-[28px] bg-white/80"
              />
            ))}
          </div>
        ) : launches.length === 0 ? (
          <div className="rounded-[28px] border border-black/5 bg-white p-8 text-center">
            <p className="text-sm font-extrabold">No coins found for this filter.</p>
            <p className="mt-1 text-xs text-black/55">
              Launch a rug-proof token on Devnet or Mainnet to see it tracked here.
            </p>
            <Link
              href="/launch"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-extrabold text-white"
            >
              Open Safe Launch
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {launches.map((coin) => {
              const solscanUrl = `https://solscan.io/token/${coin.mintAddress}${
                coin.network === "devnet" ? "?cluster=devnet" : ""
              }`;
              const certParams = new URLSearchParams({
                name: coin.name,
                symbol: coin.symbol,
                mint: coin.mintAddress,
                supply: Number(coin.supply || 0).toLocaleString(),
                network: coin.network,
                sig: coin.signature,
                ...(coin.imageUrl ? { image: coin.imageUrl } : {}),
              });
              const certUrl = `/api/launch/cert?${certParams.toString()}&download=1`;
              const isEditing = editingMint === coin.mintAddress;

              return (
                <div
                  key={coin.mintAddress}
                  className="rounded-[28px] border border-black/5 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                          src={
                            coin.imageUrl ||
                            `/api/launch/icon?s=${encodeURIComponent(coin.symbol)}&bg=6B5CE7`
                          }
                          alt={coin.symbol}
                          className="h-12 w-12 shrink-0 rounded-2xl border border-black/10 object-cover"
                        />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-base font-extrabold tracking-[-0.02em]">
                            {coin.name}
                          </h2>
                          <span className="text-xs font-extrabold text-[#6B5CE7]">
                            ${coin.symbol}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              coin.network === "devnet"
                                ? "bg-[#AB9FF2]/25 text-[#4C3DC9]"
                                : "bg-emerald-500/15 text-emerald-700"
                            }`}
                          >
                            {coin.network === "devnet" ? "DEVNET" : "MAINNET"}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-black/50">
                          {shortAddr(coin.mintAddress)} ·{" "}
                          {Number(coin.supply || 0).toLocaleString()} supply · by @
                          {coin.creatorUsername}
                        </p>
                      </div>
                    </div>

                    {coin.isOwner && !isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(coin)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1.5 text-[11px] font-extrabold text-[#4C3DC9] transition hover:bg-[#AB9FF2]/30"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit Socials
                      </button>
                    )}
                  </div>

                  {coin.description && !isEditing && (
                    <p className="mt-3 text-xs leading-relaxed font-medium text-black/70">
                      {coin.description}
                    </p>
                  )}

                  {/* Social Links Row */}
                  {!isEditing &&
                    (coin.website || coin.twitter || coin.telegram || coin.discord) && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {coin.website && (
                          <a
                            href={coin.website}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-[#F8F7FC] px-2.5 py-1 text-[11px] font-bold text-black/70 hover:text-[#6B5CE7]"
                          >
                            <Globe className="h-3 w-3" /> Website
                          </a>
                        )}
                        {coin.twitter && (
                          <a
                            href={coin.twitter}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-[#F8F7FC] px-2.5 py-1 text-[11px] font-bold text-black/70 hover:text-[#6B5CE7]"
                          >
                            X / Twitter
                          </a>
                        )}
                        {coin.telegram && (
                          <a
                            href={coin.telegram}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-[#F8F7FC] px-2.5 py-1 text-[11px] font-bold text-black/70 hover:text-[#6B5CE7]"
                          >
                            Telegram
                          </a>
                        )}
                        {coin.discord && (
                          <a
                            href={coin.discord}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-[#F8F7FC] px-2.5 py-1 text-[11px] font-bold text-black/70 hover:text-[#6B5CE7]"
                          >
                            Discord
                          </a>
                        )}
                      </div>
                    )}

                  {/* Inline Post-Launch Editor (Creator Only) */}
                  {isEditing && (
                    <form
                      onSubmit={handleSaveEdit}
                      className="mt-4 space-y-2.5 rounded-2xl border border-[#AB9FF2]/40 bg-[#F8F7FC] p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-extrabold text-[#4C3DC9] uppercase">
                          Edit Off-Chain Profile (On-Chain Supply &amp; Authorities Stay Locked)
                        </p>
                        <button
                          type="button"
                          onClick={() => setEditingMint(null)}
                          className="rounded-full p-1 text-black/50 hover:text-black"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        placeholder="Token description..."
                        className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#6B5CE7]"
                      />
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={editWebsite}
                          onChange={(e) => setEditWebsite(e.target.value)}
                          placeholder="Website (https://...)"
                          className="rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#6B5CE7]"
                        />
                        <input
                          type="text"
                          value={editTwitter}
                          onChange={(e) => setEditTwitter(e.target.value)}
                          placeholder="X / Twitter URL"
                          className="rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#6B5CE7]"
                        />
                        <input
                          type="text"
                          value={editTelegram}
                          onChange={(e) => setEditTelegram(e.target.value)}
                          placeholder="Telegram URL"
                          className="rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#6B5CE7]"
                        />
                        <input
                          type="text"
                          value={editDiscord}
                          onChange={(e) => setEditDiscord(e.target.value)}
                          placeholder="Discord Invite URL"
                          className="rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#6B5CE7]"
                        />
                      </div>
                      {saveMsg && (
                        <p className="text-[11px] font-bold text-rose-600">{saveMsg}</p>
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingMint(null)}
                          className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black/60"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={saving}
                          className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-4 py-1.5 text-xs font-extrabold text-white disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {saving ? "Saving..." : "Save Changes"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Action Row */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/5 pt-3">
                    <Link
                      href={`/check/${encodeURIComponent(coin.mintAddress)}`}
                      className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-black"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                      Veto Audit
                    </Link>
                    <a
                      href={certUrl}
                      download={`veto-cert-${coin.symbol.toLowerCase()}.png`}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F5F2FF] px-3 py-1.5 text-[11px] font-extrabold text-[#4C3DC9] hover:bg-[#AB9FF2]/30"
                    >
                      <Award className="h-3.5 w-3.5" />
                      Certificate
                    </a>
                        {coin.isOwner && (
                          <>
                        <button
                          type="button"
                          onClick={() =>
                            setLpCoin({
                              mint: coin.mintAddress,
                              symbol: coin.symbol,
                              name: coin.name,
                              network: coin.network,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5CE7]/25 bg-[#F5F2FF] px-3 py-1.5 text-xs font-extrabold text-[#6B5CE7] transition hover:bg-[#6B5CE7] hover:text-white"
                        >
                          <Droplets className="h-3.5 w-3.5" />
                          Add LP
                        </button>
                        <a
                          href={`https://x.com/intent/tweet?text=${encodeURIComponent(
                            `Just launched ${coin.symbol} (${coin.name}) via Veto Safe Launch!\n\nMint Authority: Revoked\nFreeze Authority: Disabled\nImmutable Metadata\n\nLive audit: https://mintcheck-solana.vercel.app/check/${coin.mintAddress}`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-extrabold text-[#141416] transition hover:border-black"
                        >
                          <span>𝕏</span>
                          Share
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setBadgeCoin({
                              mint: coin.mintAddress,
                              symbol: coin.symbol,
                              name: coin.name,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-extrabold text-[#141416] transition hover:border-[#6B5CE7] hover:text-[#6B5CE7]"
                        >
                          <Code2 className="h-3.5 w-3.5" />
                          Badge
                        </button>
                          </>
                        )}
                    <a
                      href={solscanUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-[#F8F7FC] px-3 py-1.5 text-[11px] font-bold text-black/70 hover:text-[#141416]"
                    >
                      Solscan <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => copyMint(coin.mintAddress)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F8F7FC] px-3 py-1.5 text-[11px] font-bold text-black/70 hover:text-[#141416]"
                    >
                      {copiedMint === coin.mintAddress ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Mint
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    
      <LiquidityPoolModal
        open={Boolean(lpCoin)}
        onClose={() => setLpCoin(null)}
        mint={lpCoin?.mint || ""}
        symbol={lpCoin?.symbol || ""}
        name={lpCoin?.name || ""}
        network={lpCoin?.network}
      />
      <EmbedBadgeModal
        open={Boolean(badgeCoin)}
        onClose={() => setBadgeCoin(null)}
        mint={badgeCoin?.mint || ""}
        symbol={badgeCoin?.symbol || ""}
        name={badgeCoin?.name || ""}
      />
    </div>
  );
}
