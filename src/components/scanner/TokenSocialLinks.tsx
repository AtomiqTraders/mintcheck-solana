"use client";

import { Globe, ExternalLink } from "lucide-react";

interface Props {
  websites?: string[];
  twitterHandle?: string | null;
  telegramHandle?: string | null;
  discordUrl?: string | null;
}

function toUrl(val: string, prefix: string) {
  const s = val.trim();
  if (/^https?:\/\//i.test(s)) return s;
  return `${prefix}${s.replace(/^@/, "")}`;
}

export function TokenSocialLinks({
  websites,
  twitterHandle,
  telegramHandle,
  discordUrl,
}: Props) {
  const website = websites?.find((w) => w && w.trim().length > 0) || null;
  const xUrl = twitterHandle ? toUrl(twitterHandle, "https://x.com/") : null;
  const tgUrl = telegramHandle ? toUrl(telegramHandle, "https://t.me/") : null;
  const dcUrl = discordUrl
    ? /^https?:\/\//i.test(discordUrl)
      ? discordUrl
      : `https://${discordUrl}`
    : null;

  if (!website && !xUrl && !tgUrl && !dcUrl) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {website && (
        <a
          href={website}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-[#F8F7FC] px-3 py-1 text-[11px] font-extrabold text-[#141416] transition hover:border-[#6B5CE7] hover:text-[#6B5CE7]"
        >
          <Globe className="h-3 w-3 text-[#6B5CE7]" />
          Website
          <ExternalLink className="h-2.5 w-2.5 opacity-50" />
        </a>
      )}
      {xUrl && (
        <a
          href={xUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-[#F8F7FC] px-3 py-1 text-[11px] font-extrabold text-[#141416] transition hover:border-[#6B5CE7] hover:text-[#6B5CE7]"
        >
          <span>𝕏</span>
          {twitterHandle?.startsWith("http") ? "X / Twitter" : `@${twitterHandle?.replace(/^@/, "")}`}
          <ExternalLink className="h-2.5 w-2.5 opacity-50" />
        </a>
      )}
      {tgUrl && (
        <a
          href={tgUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-[#F8F7FC] px-3 py-1 text-[11px] font-extrabold text-[#141416] transition hover:border-[#6B5CE7] hover:text-[#6B5CE7]"
        >
          Telegram
          <ExternalLink className="h-2.5 w-2.5 opacity-50" />
        </a>
      )}
      {dcUrl && (
        <a
          href={dcUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-[#F8F7FC] px-3 py-1 text-[11px] font-extrabold text-[#141416] transition hover:border-[#6B5CE7] hover:text-[#6B5CE7]"
        >
          Discord
          <ExternalLink className="h-2.5 w-2.5 opacity-50" />
        </a>
      )}
    </div>
  );
}
