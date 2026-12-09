export function VetoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" fill="none" className={className} aria-hidden="true">
      <rect width="128" height="128" rx="34" fill="#AB9FF2" />
      <path d="M34 38H53L65 76L81 38H96L73 94H55L34 38Z" fill="#141416" />
      <circle cx="91" cy="85" r="9" fill="#141416" />
    </svg>
  );
}

export function VetoWordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <VetoMark className="h-8 w-8 shadow-sm" />
      <span
        className={`text-lg font-extrabold tracking-[-0.04em] ${
          dark ? "text-white" : "text-[#141416]"
        }`}
      >
        veto
      </span>
    </span>
  );
}
