"use client";

import { useState } from "react";
import { X, Copy, Check, Code2 } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  mint: string;
  symbol: string;
  name: string;
}

export function EmbedBadgeModal({ open, onClose, mint, symbol, name }: Props) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [copiedKey, setCopiedKey] = useState<"html" | "md" | null>(null);

  if (!open) return null;

  const baseUrl = "https://mintcheck-solana.vercel.app";
  const auditUrl = `${baseUrl}/check/${mint}`;
  const badgeUrl = `${baseUrl}/api/badge/${mint}?theme=${theme}`;

  const htmlSnippet = `<a href="${auditUrl}" target="_blank" rel="noopener noreferrer"><img src="${badgeUrl}" alt="Veto Verified - $${symbol}" height="40" /></a>`;
  const mdSnippet = `[![Veto Verified - $${symbol}](${badgeUrl})](${auditUrl})`;

  const copyText = async (key: "html" | "md", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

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
              <Code2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-black text-[#141416]">
                Embed Veto Badge
              </h3>
              <p className="text-xs font-medium text-black/55">
                {name} (${symbol}) · Links to live audit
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

        {/* Theme toggle + live SVG preview */}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-black/45">
            Live Preview
          </span>
          <div className="inline-flex rounded-full border border-black/10 bg-[#F8F7FC] p-0.5 text-[11px] font-extrabold">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`rounded-full px-3 py-1 transition ${
                theme === "dark" ? "bg-[#141416] text-white" : "text-black/60"
              }`}
            >
              Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`rounded-full px-3 py-1 transition ${
                theme === "light" ? "bg-[#141416] text-white" : "text-black/60"
              }`}
            >
              Light
            </button>
          </div>
        </div>

        <div
          className={`mt-2 flex items-center justify-center rounded-2xl border border-black/10 p-5 ${
            theme === "dark" ? "bg-[#F8F7FC]" : "bg-[#141416]"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/badge/${mint}?theme=${theme}&symbol=${encodeURIComponent(symbol)}`}
            alt={`Veto Verified - $${symbol}`}
            height={40}
          />
        </div>

        {/* HTML Snippet */}
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-black/45">
              HTML (Website / Landing Page)
            </span>
            <button
              type="button"
              onClick={() => copyText("html", htmlSnippet)}
              className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-2.5 py-1 text-[10px] font-extrabold text-white transition hover:bg-black"
            >
              {copiedKey === "html" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy HTML
                </>
              )}
            </button>
          </div>
          <pre className="mt-1.5 overflow-x-auto rounded-2xl border border-black/10 bg-[#F8F7FC] p-2.5 font-mono text-[10px] text-[#141416]">
            {htmlSnippet}
          </pre>
        </div>

        {/* Markdown Snippet */}
        <div className="mt-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-black/45">
              Markdown (GitHub / Docs)
            </span>
            <button
              type="button"
              onClick={() => copyText("md", mdSnippet)}
              className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#141416] transition hover:border-black"
            >
              {copiedKey === "md" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy MD
                </>
              )}
            </button>
          </div>
          <pre className="mt-1.5 overflow-x-auto rounded-2xl border border-black/10 bg-[#F8F7FC] p-2.5 font-mono text-[10px] text-[#141416]">
            {mdSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
