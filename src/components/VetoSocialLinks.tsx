import React from "react";

const LINKS = [
  {
    label: "𝕏 @sanskarbuilds",
    href: "https://x.com/sanskarbuilds",
    aria: "Follow Sanskar on X",
    style:
      "border-[#141416]/15 bg-[#141416] text-white hover:bg-[#2a2a30] hover:-translate-y-0.5",
  },
  {
    label: "Discord",
    href: "https://discord.gg/HAGXa9JGJs",
    aria: "Join Veto Discord server",
    style:
      "border-[#5865F2]/30 bg-[#5865F2] text-white hover:bg-[#4752C4] hover:-translate-y-0.5",
  },
  {
    label: "GitHub",
    href: "https://github.com/AtomiqTraders",
    aria: "View AtomiqTraders on GitHub",
    style:
      "border-[#6B5CE7]/30 bg-[#F5F2FF] text-[#4C3FD1] hover:bg-[#6B5CE7] hover:text-white hover:-translate-y-0.5",
  },
];

export function VetoSocialLinks() {
  return (
    <div className="relative mx-auto mt-3 inline-flex flex-col items-center rounded-3xl border-2 border-dashed border-[#6B5CE7]/40 bg-white/85 px-4 pt-4 pb-3 shadow-sm backdrop-blur-xs">
      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full border border-[#6B5CE7]/30 bg-[#F5F2FF] px-3 py-0.5 text-[10px] font-black tracking-widest text-[#6B5CE7] uppercase shadow-2xs">
        ✦ Socials
      </span>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {LINKS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.aria}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold shadow-xs transition duration-150 ${item.style}`}
          >
            <span>{item.label}</span>
            <span aria-hidden="true" className="text-[10px] opacity-80">
              ↗
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
