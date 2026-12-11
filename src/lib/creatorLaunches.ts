export type CreatorLaunchRecord = {
  mintAddress: string;
  name: string;
  symbol: string;
  supply: string;
  network: "mainnet-beta" | "devnet";
  signature: string;
  createdAt: number;
};

function keyFor(discordUserId: string) {
  return `veto_creator_launches_${discordUserId}`;
}

export function loadCreatorLaunches(discordUserId: string): CreatorLaunchRecord[] {
  if (typeof window === "undefined" || !discordUserId) return [];
  try {
    const raw = localStorage.getItem(keyFor(discordUserId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CreatorLaunchRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveCreatorLaunch(
  discordUserId: string,
  record: CreatorLaunchRecord
): CreatorLaunchRecord[] {
  const existing = loadCreatorLaunches(discordUserId).filter(
    (item) => item.mintAddress !== record.mintAddress
  );
  const next = [record, ...existing].slice(0, 50);
  try {
    localStorage.setItem(keyFor(discordUserId), JSON.stringify(next));
  } catch {}
  return next;
}
