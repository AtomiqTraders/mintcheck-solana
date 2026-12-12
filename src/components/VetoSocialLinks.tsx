import React from "react";

const LINKS = [
  {
    label: "𝕏 @sanskarbuilds",
    href: "https://x.com/sanskarbuilds",
    aria: "Follow Sanskar on X",
  },
  {
    label: "Discord",
    href: "https://discord.gg/HAGXa9JGJs",
    aria: "Join Veto Discord server",
  },
  {
    label: "GitHub",
    href: "https://github.com/AtomiqTraders",
    aria: "View AtomiqTraders on GitHub",
  },
];

export function VetoSocialLinks() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {LINKS.map((item) => (
        <a
          key={item.href}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.aria}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#141416] shadow-xs transition hover:border-[#6B5CE7] hover:text-[#6B5CE7]"
        >
          {item.label}
        </a>
      ))}
    </div>
  );
}
