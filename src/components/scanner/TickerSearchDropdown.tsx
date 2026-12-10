"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import type { TokenSearchResult } from "@/app/api/search/route";

function fmtUsd(v: number | null): string {
  if (v === null) return "N/A";
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

export default function TickerSearchDropdown({
  query,
  onSelect,
}: {
  query: string;
  onSelect: (mint: string) => void;
}) {
  const [results, setResults] = useState<TokenSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const trimmed = query.trim();
  // Only run ticker search when input looks like a name/symbol (not a 32-44 char mint)
  const isTickerQuery =
    trimmed.length >= 2 && trimmed.length < 30 && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed);

  useEffect(() => {
    if (!isTickerQuery) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const json = (await res.json()) as { results?: TokenSearchResult[] };
        if (!cancelled) setResults(json.results || []);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed, isTickerQuery]);

  if (!isTickerQuery) return null;

  return (
    <div className="mb-4 overflow-hidden rounded-3xl border border-black/10 bg-white shadow-[0_18px_45px_-16px_rgba(20,20,22,0.16)]">
      <div className="flex items-center justify-between border-b border-black/5 px-4 py-2 text-[10px] font-extrabold tracking-wide text-black/45 uppercase">
        <span className="inline-flex items-center gap-1">
          <Search className="h-3 w-3 text-[#6B5CE7]" />
          Solana Matches for &ldquo;{trimmed}&rdquo;
        </span>
        {searching && <Loader2 className="h-3 w-3 animate-spin text-[#6B5CE7]" />}
      </div>

      {!searching && results.length === 0 ? (
        <p className="px-4 py-3 text-xs font-medium text-black/45">
          No Solana tokens found — try a ticker like BONK, WIF, JUP, or paste a mint.
        </p>
      ) : (
        <div className="divide-y divide-black/5">
          {results.map((r) => (
            <button
              key={r.mint}
              type="button"
              onClick={() => {
                setResults([]);
                onSelect(r.mint);
              }}
              className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-[#F5F2FF]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {r.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.imageUrl}
                    alt={r.symbol}
                    className="h-8 w-8 shrink-0 rounded-full bg-[#F5F2FF] object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F2FF] text-[10px] font-extrabold">
                    {r.symbol.slice(0, 3)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#141416]">
                    ${r.symbol}{" "}
                    <span className="font-medium text-black/45">· {r.name}</span>
                  </p>
                  <p className="font-mono text-[10px] text-black/45">
                    {r.mint.slice(0, 5)}...{r.mint.slice(-4)} · {r.dexName}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-[11px] font-extrabold text-[#141416]">
                  Liq {fmtUsd(r.liquidityUsd)}
                </p>
                <p className="font-mono text-[10px] text-black/45">
                  24h {fmtUsd(r.volume24hUsd)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
