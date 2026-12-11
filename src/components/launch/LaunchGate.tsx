"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Lock,
  ShieldCheck,
  Rocket,
  LogOut,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { VetoWordmark } from "@/components/VetoLogo";
import SafeLaunchStudio from "@/components/launch/SafeLaunchStudio";
import {
  CreatorLaunchRecord,
  loadCreatorLaunches,
  saveCreatorLaunch,
} from "@/lib/creatorLaunches";

type DiscordUser = {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
};

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export default function LaunchGate() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<DiscordUser | null>(null);
  const [configured, setConfigured] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [launches, setLaunches] = useState<CreatorLaunchRecord[]>([]);
  const [copiedMint, setCopiedMint] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const err = sp.get("auth_error");
      if (err) setAuthError(err);
    }

    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { user: DiscordUser | null; configured: boolean }) => {
        setUser(data.user || null);
        setConfigured(Boolean(data.configured));
        if (data.user?.id) {
          setLaunches(loadCreatorLaunches(data.user.id));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setLaunches([]);
  };

  const handleLaunchSuccess = (record: CreatorLaunchRecord) => {
    if (!user?.id) return;
    const updated = saveCreatorLaunch(user.id, record);
    setLaunches(updated);
  };

  const copyMint = async (mint: string) => {
    try {
      await navigator.clipboard.writeText(mint);
      setCopiedMint(mint);
      setTimeout(() => setCopiedMint(null), 1500);
    } catch {}
  };

  if (loading) {
    return (
      <div className="min-h-screen px-4 pt-5 pb-20 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <div className="h-14 animate-pulse rounded-full bg-white/80" />
          <div className="mt-8 h-64 animate-pulse rounded-[32px] bg-white/80" />
        </div>
      </div>
    );
  }

  // Locked screen when not signed in with Discord
  if (!user) {
    return (
      <div className="min-h-screen px-4 pt-5 pb-20 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <header className="mb-8 flex items-center justify-between gap-2 rounded-full border border-black/5 bg-white/90 px-2.5 py-2 shadow-[0_8px_30px_-14px_rgba(20,20,22,0.12)] backdrop-blur-md sm:px-3">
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

          <section className="rounded-[32px] border border-black/5 bg-white p-6 text-center shadow-[0_14px_45px_-18px_rgba(20,20,22,0.12)] sm:p-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#5865F2]/12 text-[#5865F2]">
              <Lock className="h-6 w-6" />
            </div>

            <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Creator Access Required
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-[#141416] sm:text-3xl">
              Sign in with Discord to Launch
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-black/60">
              Veto Safe Launch is locked behind a Creator Account so you can
              track every rug-proof coin you deploy, copy mint addresses, and
              jump straight to live Veto audits in one place.
            </p>

            <div className="mx-auto mt-6 grid max-w-md grid-cols-1 gap-2.5 text-left text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2 rounded-2xl bg-[#F8F7FC] p-3 font-bold text-[#141416]">
                <Rocket className="h-4 w-4 shrink-0 text-[#6B5CE7]" />
                Track all launched coins
              </div>
              <div className="flex items-center gap-2 rounded-2xl bg-[#F8F7FC] p-3 font-bold text-[#141416]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                Atomic anti-rug guarantees
              </div>
            </div>

            {(authError || !configured) && (
              <div className="mx-auto mt-5 flex max-w-md items-start gap-2 rounded-2xl bg-amber-500/12 p-3 text-left text-xs font-semibold text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {!configured || authError === "discord_not_configured"
                    ? "Discord OAuth env vars (DISCORD_CLIENT_ID & DISCORD_CLIENT_SECRET) are not set in Vercel yet."
                    : `Discord login failed (${authError}). Please try again.`}
                </span>
              </div>
            )}

            <a
              href="/api/auth/discord"
              className="mx-auto mt-6 inline-flex w-full max-w-sm items-center justify-center gap-2.5 rounded-full bg-[#5865F2] px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_12px_30px_-10px_rgba(88,101,242,0.55)] transition hover:bg-[#4752C4]"
            >
              <DiscordIcon className="h-5 w-5" />
              Continue with Discord
            </a>

            <p className="mt-3 text-[11px] text-black/45">
              Read-only Discord profile (username &amp; avatar). Veto never
              posts to your servers or DMs.
            </p>
          </section>
        </div>
      </div>
    );
  }

  // Logged-in creator bar + My Launched Coins dashboard passed into SafeLaunchStudio
  const creatorBanner = (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#5865F2]/20 bg-white px-4 py-3 shadow-[0_10px_30px_-18px_rgba(88,101,242,0.25)]">
        <div className="flex items-center gap-2.5">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.username}
              className="h-8 w-8 rounded-full border border-black/10 object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#5865F2] text-white">
              <DiscordIcon className="h-4 w-4" />
            </div>
          )}
          <div>
            <p className="text-xs font-extrabold text-[#141416]">
              {user.globalName || user.username}
            </p>
            <p className="font-mono text-[10px] font-semibold text-black/50">
              @{user.username} · {launches.length} launched{" "}
              {launches.length === 1 ? "coin" : "coins"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-3 py-1.5 text-[11px] font-bold text-black/65 transition hover:bg-black/10 hover:text-black"
        >
          <LogOut className="h-3 w-3" />
          Sign out
        </button>
      </div>

      {launches.length > 0 && (
        <section className="rounded-3xl border border-black/5 bg-white p-4 shadow-[0_12px_36px_-18px_rgba(20,20,22,0.1)]">
          <p className="mb-2.5 text-[11px] font-extrabold tracking-wide text-[#6B5CE7] uppercase">
            My Launched Coins ({launches.length})
          </p>
          <div className="space-y-2">
            {launches.map((coin) => {
              const cluster = coin.network === "devnet" ? "?cluster=devnet" : "";
              return (
                <div
                  key={coin.mintAddress}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F8F7FC] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-extrabold text-[#141416]">
                        {coin.name}
                      </span>
                      <span className="font-mono text-[11px] font-extrabold text-[#6B5CE7]">
                        ${coin.symbol}
                      </span>
                      <span className="rounded-full bg-[#F5F2FF] px-2 py-0.5 font-mono text-[9px] font-bold text-[#4C3DC9] uppercase">
                        {coin.network === "devnet" ? "Devnet" : "Mainnet"}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-black/50">
                      {coin.mintAddress.slice(0, 8)}...{coin.mintAddress.slice(-6)} ·{" "}
                      {Number(coin.supply).toLocaleString()} supply
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyMint(coin.mintAddress)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#141416] shadow-xs hover:bg-[#F5F2FF]"
                    >
                      {copiedMint === coin.mintAddress ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedMint === coin.mintAddress ? "Copied" : "Mint"}
                    </button>

                    {coin.network === "mainnet-beta" && (
                      <Link
                        href={`/check/${encodeURIComponent(coin.mintAddress)}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-black"
                      >
                        Audit
                        <ArrowRight className="h-2.5 w-2.5" />
                      </Link>
                    )}

                    <a
                      href={`https://solscan.io/tx/${encodeURIComponent(
                        coin.signature
                      )}${cluster}`}
                      target="_blank"
                      rel="noreferrer"
                      title="View on Solscan"
                      className="inline-flex items-center rounded-full bg-[#F5F2FF] p-1.5 text-[#4C3DC9] hover:bg-[#EAE4FF]"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <SafeLaunchStudio
      creatorSlot={creatorBanner}
      onLaunchSuccess={handleLaunchSuccess}
    />
  );
}
