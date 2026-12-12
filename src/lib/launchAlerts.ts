export interface LaunchAlertPayload {
  mintAddress: string;
  name: string;
  symbol: string;
  network?: string;
  supply?: string | number;
  imageUrl?: string | null;
  creatorUsername?: string | null;
  website?: string | null;
  twitter?: string | null;
}

function shortAddr(addr: string) {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-6)}`;
}

function escHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function notifyNewLaunch(payload: LaunchAlertPayload): Promise<void> {
  const discordWebhook = process.env.DISCORD_LAUNCH_WEBHOOK_URL?.trim();
  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tgChatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!discordWebhook && !(tgToken && tgChatId)) return;

  const isDevnet = payload.network === "devnet";
  const netLabel = isDevnet ? "DEVNET" : "MAINNET";
  const baseUrl = "https://mintcheck-solana.vercel.app";
  const auditUrl = `${baseUrl}/check/${payload.mintAddress}${isDevnet ? "?network=devnet" : ""}`;
  const solscanUrl = `https://solscan.io/token/${payload.mintAddress}${isDevnet ? "?cluster=devnet" : ""}`;
  const supplyStr = payload.supply ? Number(payload.supply).toLocaleString("en-US") : "Fixed";

  const tasks: Promise<unknown>[] = [];

  // 1. Discord Rich Embed
  if (discordWebhook) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);

    const fields = [
      { name: "Mint Address", value: `\`${shortAddr(payload.mintAddress)}\``, inline: true },
      { name: "Supply", value: supplyStr, inline: true },
      { name: "Network", value: `Solana ${netLabel}`, inline: true },
      {
        name: "Anti-Rug Checks",
        value: "✅ Mint Authority Revoked · ✅ Freeze Disabled · ✅ Immutable Metadata",
        inline: false,
      },
      {
        name: "Links",
        value: `[Inspect on Veto](${auditUrl}) · [Solscan](${solscanUrl})${
          payload.website ? ` · [Website](${payload.website})` : ""
        }${payload.twitter ? ` · [X](${payload.twitter})` : ""}`,
        inline: false,
      },
    ];

    const body = {
      username: "Veto Launch Radar",
      embeds: [
        {
          title: `🚀 New Veto Safe Launch: ${payload.name} ($${payload.symbol.toUpperCase()})`,
          url: auditUrl,
          color: isDevnet ? 0x6b5ce7 : 0x10b981,
          thumbnail: payload.imageUrl ? { url: payload.imageUrl } : undefined,
          fields,
          footer: {
            text: payload.creatorUsername
              ? `Launched by @${payload.creatorUsername} · Veto`
              : "Veto Safe Launch",
          },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    tasks.push(
      fetch(discordWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
        .catch(() => {})
        .finally(() => clearTimeout(timer))
    );
  }

  // 2. Telegram Channel / Group Message
  if (tgToken && tgChatId) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);

    const text = [
      `🚀 <b>New Veto Safe Launch (${netLabel})</b>`,
      `<b>${escHtml(payload.name)}</b> ($${escHtml(payload.symbol.toUpperCase())})`,
      ``,
      `• <b>Mint:</b> <code>${escHtml(payload.mintAddress)}</code>`,
      `• <b>Supply:</b> ${escHtml(supplyStr)}`,
      `• <b>Security:</b> Mint Revoked · Freeze Disabled · Immutable`,
      ``,
      `<a href="${auditUrl}">🔍 Live Veto Audit</a> · <a href="${solscanUrl}">Solscan</a>`,
    ].join("\n");

    tasks.push(
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: tgChatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: false,
        }),
        signal: controller.signal,
      })
        .catch(() => {})
        .finally(() => clearTimeout(timer))
    );
  }

  await Promise.allSettled(tasks);
}
