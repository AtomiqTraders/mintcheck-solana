import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { isValidSolanaAddress } from "@/lib/solana";
import { fetchWalletPnl } from "@/lib/walletPnl";

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const METAPLEX_PROGRAM = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s"
);
const RAYDIUM_V4 = "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8";
const PUMP_BONDING = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
const PUMPSWAP_AMM = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA";
const PROGRAM_AUTHORITIES = new Set([
  "11111111111111111111111111111111",
  "TSLvdd1pWpHVjahSpsvCXUbgwsL3JAcvokwaKt1eokM", // Pump.fun mint authority
]);

async function rpcCall(method: string, params: unknown[]) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { result?: unknown };
  return json.result ?? null;
}

async function fetchCgJson(path: string) {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  const targets: { url: string; headers: HeadersInit }[] = apiKey
    ? [
        {
          url: `https://pro-api.coingecko.com/api/v3${path}`,
          headers: { "x-cg-pro-api-key": apiKey, Accept: "application/json" },
        },
        {
          url: `https://api.coingecko.com/api/v3${path}`,
          headers: { "x-cg-demo-api-key": apiKey, Accept: "application/json" },
        },
      ]
    : [
        {
          url: `https://api.coingecko.com/api/v3${path}`,
          headers: { Accept: "application/json" },
        },
      ];

  for (const t of targets) {
    try {
      const res = await fetch(t.url, { headers: t.headers, cache: "no-store" });
      if (res.ok) return await res.json();
    } catch {
      continue;
    }
  }
  return null;
}

type ParsedMetaplex = {
  updateAuthority: string;
  isMutable: boolean;
  creators: string[];
};

function parseMetaplexBuffer(buf: Buffer, expectedMint: string): ParsedMetaplex | null {
  try {
    if (buf.length < 110 || buf[0] !== 4) return null;
    const updateAuthority = new PublicKey(buf.subarray(1, 33)).toBase58();
    const mint = new PublicKey(buf.subarray(33, 65)).toBase58();
    if (mint !== expectedMint) return null;

    let o = 65;
    // Skip Borsh strings: name, symbol, uri
    for (let i = 0; i < 3; i++) {
      if (o + 4 > buf.length) return null;
      const len = buf.readUInt32LE(o);
      o += 4 + len;
    }
    if (o + 3 > buf.length) return null;
    o += 2; // sellerFeeBasisPoints

    const hasCreators = buf[o];
    o += 1;
    const creators: string[] = [];
    if (hasCreators === 1) {
      if (o + 4 > buf.length) return null;
      const count = buf.readUInt32LE(o);
      o += 4;
      if (count > 10 || o + count * 34 > buf.length) return null;
      for (let i = 0; i < count; i++) {
        creators.push(new PublicKey(buf.subarray(o, o + 32)).toBase58());
        o += 34;
      }
    }
    if (o + 2 > buf.length) return null;
    o += 1; // primarySaleHappened
    const isMutable = buf[o] === 1;

    return { updateAuthority, isMutable, creators };
  } catch {
    return null;
  }
}

export type SecurityAuditPayload = {
  mint: string;
  metadata: {
    found: boolean;
    isMutable: boolean | null;
    updateAuthority: string | null;
    label: string;
  };
  lp: {
    poolAddress: string | null;
    dexLabel: string;
    reserveUsd: number | null;
    status: "BURNED" | "PROGRAM_LOCKED" | "CONCENTRATED" | "UNLOCKED" | "UNKNOWN";
    burnedPct: number | null;
    lpMint: string | null;
    graduationPct: number | null;
    headline: string;
  };
  deployer: {
    address: string | null;
    source: string;
    balance: number | null;
    supplyPct: number | null;
    solBalance: number | null;
    status: "EXITED" | "HOLDING_LIGHT" | "HOLDING_HEAVY" | "UNKNOWN";
    pnl: {
      netPnlUsd: number;
      winRatePct: number | null;
      tier: "SMART_MONEY" | "PROFITABLE" | "UNDERWATER" | "ACTIVE";
    } | null;
    history?: {
      recentMintCount: number;
      recentTxCount: number;
      status: "SERIAL_LAUNCHER" | "REPEAT_DEPLOYER" | "CLEAN" | "UNKNOWN";
      label: string;
    };
  };
  bundle?: {
    status: "BUNDLED" | "SNIPED" | "CLEAN" | "MATURE" | "UNKNOWN";
    launchSlot: number | null;
    bundleCount: number;
    sniperCount: number;
    bundleWallets: string[];
    sniperWallets: string[];
    headline: string;
  };
};

export async function GET(req: NextRequest) {
  const mint = (req.nextUrl.searchParams.get("mint") || "").trim();
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ error: "Invalid Solana mint." }, { status: 400 });
  }

  const mintPk = new PublicKey(mint);
  const [metaPda] = await PublicKey.findProgramAddress(
    [
      Buffer.from("metadata"),
      Buffer.from(METAPLEX_PROGRAM.toBytes()),
      Buffer.from(mintPk.toBytes()),
    ],
    METAPLEX_PROGRAM
  );

  // Parallel fetch: Metaplex PDA, CoinGecko token+pools, CoinGecko token info, token supply
  const [metaAccRaw, cgTokenRaw, cgInfoRaw, supplyRaw] = await Promise.all([
    rpcCall("getAccountInfo", [metaPda.toBase58(), { encoding: "base64" }]),
    fetchCgJson(`/onchain/networks/solana/tokens/${encodeURIComponent(mint)}?include=top_pools`),
    fetchCgJson(`/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/info`),
    rpcCall("getTokenSupply", [mint]),
  ]);

  // 1. Parse Metaplex Metadata PDA
  const metaB64 = (metaAccRaw as { value?: { data?: [string, string] } } | null)
    ?.value?.data?.[0];
  const parsedMeta = metaB64
    ? parseMetaplexBuffer(Buffer.from(metaB64, "base64"), mint)
    : null;

  const metadata = {
    found: Boolean(parsedMeta),
    isMutable: parsedMeta ? parsedMeta.isMutable : null,
    updateAuthority: parsedMeta?.updateAuthority || null,
    label: !parsedMeta
      ? "Token-2022 / Off-PDA Metadata"
      : parsedMeta.isMutable
        ? "Mutable (Editable by Authority)"
        : "Immutable (Locked On-Chain)",
  };

  // 2. Inspect Primary Liquidity Pool from CoinGecko + Direct Solana RPC
  const included = (
    cgTokenRaw as {
      included?: Array<{
        type?: string;
        attributes?: {
          address?: string;
          reserve_in_usd?: string | null;
          locked_liquidity_percentage?: string | number | null;
        };
        relationships?: { dex?: { data?: { id?: string } } };
      }>;
    } | null
  )?.included || [];

  const topPool = included.find((i) => i.type === "pool");
  const poolAddress = topPool?.attributes?.address || null;
  const dexId = topPool?.relationships?.dex?.data?.id || "";
  const reserveUsd = topPool?.attributes?.reserve_in_usd
    ? Number(topPool.attributes.reserve_in_usd)
    : null;
  const cgLockedPct =
    topPool?.attributes?.locked_liquidity_percentage !== undefined &&
    topPool?.attributes?.locked_liquidity_percentage !== null
      ? Number(topPool.attributes.locked_liquidity_percentage)
      : null;

  const launchpad = (
    cgInfoRaw as {
      data?: {
        attributes?: {
          launchpad_details?: {
            graduation_percentage?: number | null;
            completed?: boolean | null;
          } | null;
        };
      };
    } | null
  )?.data?.attributes?.launchpad_details;

  const graduationPct =
    typeof launchpad?.graduation_percentage === "number"
      ? launchpad.graduation_percentage
      : null;

  const lp: SecurityAuditPayload["lp"] = {
    poolAddress,
    dexLabel: dexId ? dexId.replace(/-/g, " ").toUpperCase() : "SOLANA DEX",
    reserveUsd: reserveUsd !== null && Number.isFinite(reserveUsd) ? reserveUsd : null,
    status: "UNKNOWN",
    burnedPct: null,
    lpMint: null,
    graduationPct,
    headline: "Primary pool structure could not be verified.",
  };

  if (poolAddress && isValidSolanaAddress(poolAddress)) {
    const poolRaw = (await rpcCall("getAccountInfo", [
      poolAddress,
      { encoding: "base64" },
    ])) as { value?: { owner?: string; data?: [string, string] } } | null;

    const ownerProg = poolRaw?.value?.owner || "";
    const poolB64 = poolRaw?.value?.data?.[0];

    if (ownerProg === RAYDIUM_V4 && poolB64) {
      const buf = Buffer.from(poolB64, "base64");
      if (buf.length === 752) {
        const baseMint = new PublicKey(buf.subarray(400, 432)).toBase58();
        const quoteMint = new PublicKey(buf.subarray(432, 464)).toBase58();
        if (baseMint === mint || quoteMint === mint) {
          const lpMint = new PublicKey(buf.subarray(464, 496)).toBase58();
          const lpReserveRaw = buf.readBigUInt64LE(720);
          lp.lpMint = lpMint;
          lp.dexLabel = "RAYDIUM AMM V4";

          const lpSupplyRes = (await rpcCall("getAccountInfo", [
            lpMint,
            { encoding: "jsonParsed" },
          ])) as {
            value?: {
              data?: { parsed?: { type?: string; info?: { supply?: string } } };
            };
          } | null;

          const lpInfo = lpSupplyRes?.value?.data?.parsed;
          if (lpInfo?.type === "mint" && lpInfo.info?.supply !== undefined) {
            const actualSupply = BigInt(lpInfo.info.supply);
            if (lpReserveRaw > BigInt(0) && (lp.reserveUsd ?? 0) >= 1000) {
              const burned =
                lpReserveRaw > actualSupply ? lpReserveRaw - actualSupply : BigInt(0);
              const pct = Math.min(
                100,
                Math.max(0, Number((burned * BigInt(10000)) / lpReserveRaw) / 100)
              );
              lp.burnedPct = pct;
              if (pct >= 90) {
                lp.status = "BURNED";
                lp.headline = `${pct.toFixed(1)}% of Raydium V4 LP tokens are permanently burned on-chain.`;
              } else if (pct >= 50) {
                lp.status = "UNLOCKED";
                lp.headline = `${pct.toFixed(1)}% LP burned — remaining ${(100 - pct).toFixed(1)}% is circulating.`;
              } else {
                lp.status = "UNLOCKED";
                lp.headline = `Only ${pct.toFixed(1)}% LP burned — liquidity could be pulled by LP holders.`;
              }
            } else {
              lp.status = "UNLOCKED";
              lp.headline = "Pool liquidity is very thin or depleted.";
            }
          }
        }
      }
    } else if (ownerProg === PUMP_BONDING || dexId.includes("pump-fun")) {
      lp.dexLabel = "PUMP.FUN CURVE";
      lp.status = "PROGRAM_LOCKED";
      lp.headline =
        graduationPct !== null
          ? `Bonding curve is program-managed (${graduationPct.toFixed(0)}% toward graduation).`
          : "Liquidity sits inside Pump.fun's bonding curve program.";
    } else if (ownerProg === PUMPSWAP_AMM || dexId.includes("pumpswap")) {
      lp.dexLabel = "PUMPSWAP AMM";
      lp.status = launchpad?.completed ? "PROGRAM_LOCKED" : "CONCENTRATED";
      lp.headline = launchpad?.completed
        ? "Graduated from Pump.fun onto PumpSwap AMM."
        : "Active PumpSwap AMM liquidity pool.";
    } else if (cgLockedPct !== null && Number.isFinite(cgLockedPct) && cgLockedPct > 0) {
      lp.burnedPct = cgLockedPct;
      lp.status = cgLockedPct >= 80 ? "BURNED" : "UNLOCKED";
      lp.headline = `CoinGecko reports ${cgLockedPct.toFixed(1)}% locked liquidity on ${lp.dexLabel}.`;
    } else {
      lp.status = "CONCENTRATED";
      lp.headline = `${lp.dexLabel} uses concentrated/NFT LP positions rather than a burnable LP mint.`;
    }
  }

  // 3. Resolve Creator / Deployer Wallet
  let deployerAddr: string | null = null;
  let deployerSource = "Unavailable";

  const validCreator = parsedMeta?.creators.find(
    (c) => isValidSolanaAddress(c) && !PROGRAM_AUTHORITIES.has(c)
  );
  if (validCreator) {
    deployerAddr = validCreator;
    deployerSource = "Metaplex Creator";
  } else if (
    parsedMeta?.updateAuthority &&
    !PROGRAM_AUTHORITIES.has(parsedMeta.updateAuthority)
  ) {
    deployerAddr = parsedMeta.updateAuthority;
    deployerSource = "Update Authority";
  } else {
    // Only inspect creation tx if mint has < 100 signatures so we never misattribute old tokens
    const sigs = (await rpcCall("getSignaturesForAddress", [
      mint,
      { limit: 100 },
    ])) as Array<{ signature?: string }> | null;
    if (sigs && sigs.length > 0 && sigs.length < 100) {
      const oldestSig = sigs[sigs.length - 1]?.signature;
      if (oldestSig) {
        const tx = (await rpcCall("getTransaction", [
          oldestSig,
          { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
        ])) as {
          transaction?: {
            message?: { accountKeys?: Array<string | { pubkey?: string }> };
          };
        } | null;
        const firstKey = tx?.transaction?.message?.accountKeys?.[0];
        const feePayer =
          typeof firstKey === "string" ? firstKey : firstKey?.pubkey || null;
        if (feePayer && isValidSolanaAddress(feePayer)) {
          deployerAddr = feePayer;
          deployerSource = "Mint Creation Tx";
        }
      }
    }
  }

  const totalSupply =
    (supplyRaw as { value?: { uiAmount?: number | null } } | null)?.value
      ?.uiAmount ?? null;

  const deployer: SecurityAuditPayload["deployer"] = {
    address: deployerAddr,
    source: deployerSource,
    balance: null,
    supplyPct: null,
    solBalance: null,
    status: "UNKNOWN",
    pnl: null,
  };

  if (deployerAddr) {
    const [depTokenRaw, depSolRaw, depPnl] = await Promise.all([
      rpcCall("getTokenAccountsByOwner", [
        deployerAddr,
        { mint },
        { encoding: "jsonParsed" },
      ]),
      rpcCall("getBalance", [deployerAddr]),
      fetchWalletPnl(deployerAddr, false),
    ]);

    const accounts =
      (
        depTokenRaw as {
          value?: Array<{
            account?: {
              data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number | null } } } };
            };
          }>;
        } | null
      )?.value || [];

    let bal = 0;
    for (const a of accounts) {
      bal += a.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0;
    }
    const pct = totalSupply && totalSupply > 0 ? (bal / totalSupply) * 100 : null;
    const lamports = (depSolRaw as { value?: number } | null)?.value ?? null;

    deployer.balance = bal;
    deployer.supplyPct = pct;
    deployer.solBalance = lamports !== null ? lamports / 1_000_000_000 : null;
    deployer.status =
      bal <= 0
        ? "EXITED"
        : pct !== null && pct >= 5
          ? "HOLDING_HEAVY"
          : "HOLDING_LIGHT";
    if (depPnl) {
      deployer.pnl = {
        netPnlUsd: depPnl.netPnlUsd,
        winRatePct: depPnl.winRatePct,
        tier: depPnl.tier,
      };
    }
  }

  // Serial Deployer History Check (inspect recent deployer txs for multiple mint launches)
  if (deployerAddr) {
    try {
      const depSigs = (await rpcCall("getSignaturesForAddress", [
        deployerAddr,
        { limit: 35 },
      ])) as Array<{ signature?: string }> | null;

      if (Array.isArray(depSigs) && depSigs.length > 0) {
        const sampleSigs = depSigs
          .slice(0, 8)
          .map((s) => s.signature)
          .filter((s): s is string => Boolean(s));

        const sampleTxs = await Promise.all(
          sampleSigs.map((sig) =>
            rpcCall("getTransaction", [
              sig,
              { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
            ])
          )
        );

        const createdMints = new Set<string>();
        for (const rawTx of sampleTxs) {
          const tx = rawTx as {
            meta?: { logMessages?: string[] };
            transaction?: {
              message?: {
                instructions?: Array<{
                  programId?: string;
                  parsed?: { type?: string; info?: { mint?: string } };
                }>;
              };
            };
          } | null;
          if (!tx) continue;

          const ixs = tx.transaction?.message?.instructions || [];
          let foundMintInTx = false;
          for (const ix of ixs) {
            const t = ix.parsed?.type;
            if (t === "initializeMint" || t === "initializeMint2") {
              if (ix.parsed?.info?.mint) createdMints.add(ix.parsed.info.mint);
              else createdMints.add(`mint-${createdMints.size + 1}`);
              foundMintInTx = true;
            }
          }
          if (!foundMintInTx) {
            const logs = tx.meta?.logMessages || [];
            if (
              logs.some(
                (l) =>
                  l.includes("Instruction: InitializeMint") ||
                  (l.includes(PUMP_BONDING) && l.includes("Instruction: Create"))
              )
            ) {
              createdMints.add(`launch-${createdMints.size + 1}`);
            }
          }
        }

        const recentMintCount = createdMints.size;
        deployer.history = {
          recentMintCount,
          recentTxCount: depSigs.length,
          status:
            recentMintCount >= 3
              ? "SERIAL_LAUNCHER"
              : recentMintCount === 2
                ? "REPEAT_DEPLOYER"
                : "CLEAN",
          label:
            recentMintCount >= 3
              ? `Serial Launcher · ${recentMintCount}+ launches in recent txs`
              : recentMintCount === 2
                ? "Repeat Deployer · 2 recent launches"
                : `Clean History · ${depSigs.length}${depSigs.length >= 35 ? "+" : ""} txs`,
        };
      }
    } catch {
      // Non-fatal
    }
  }

  // Bundled Launch & Early Sniper Scan (Block 0 + first 30s buyers)
  let bundle: SecurityAuditPayload["bundle"] = {
    status: "UNKNOWN",
    launchSlot: null,
    bundleCount: 0,
    sniperCount: 0,
    bundleWallets: [],
    sniperWallets: [],
    headline: "Launch block data unavailable on RPC.",
  };

  try {
    const mintSigs = (await rpcCall("getSignaturesForAddress", [
      mint,
      { limit: 100 },
    ])) as Array<{
      signature?: string;
      slot?: number;
      blockTime?: number | null;
      err?: unknown;
    }> | null;

    if (Array.isArray(mintSigs) && mintSigs.length >= 100) {
      bundle = {
        status: "MATURE",
        launchSlot: null,
        bundleCount: 0,
        sniperCount: 0,
        bundleWallets: [],
        sniperWallets: [],
        headline: "Established token (100+ txs) — launch block archived.",
      };
    } else if (Array.isArray(mintSigs) && mintSigs.length > 0) {
      const validSigs = mintSigs.filter((s) => !s.err && s.signature);
      const oldest = validSigs[validSigs.length - 1];
      const launchSlot = oldest?.slot ?? null;
      const launchTime = oldest?.blockTime ?? null;

      if (launchSlot !== null) {
        const earlyCandidates = validSigs
          .filter((s) => {
            if (s.signature === oldest.signature) return false;
            const sameOrNextSlot =
              typeof s.slot === "number" && s.slot <= launchSlot + 1;
            const within30s =
              launchTime !== null &&
              typeof s.blockTime === "number" &&
              s.blockTime <= launchTime + 30;
            return sameOrNextSlot || within30s;
          })
          .slice(-10);

        const earlyTxs = await Promise.all(
          earlyCandidates.map((c) =>
            rpcCall("getTransaction", [
              c.signature!,
              { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
            ]).then((tx) => ({ metaSig: c, tx }))
          )
        );

        const bundleSet = new Set<string>();
        const sniperSet = new Set<string>();

        for (const { metaSig, tx } of earlyTxs) {
          const parsedTx = tx as {
            transaction?: {
              message?: { accountKeys?: Array<string | { pubkey?: string }> };
            };
          } | null;
          const firstKey = parsedTx?.transaction?.message?.accountKeys?.[0];
          const buyer =
            typeof firstKey === "string" ? firstKey : firstKey?.pubkey || null;
          if (
            !buyer ||
            buyer === deployerAddr ||
            PROGRAM_AUTHORITIES.has(buyer) ||
            !isValidSolanaAddress(buyer)
          ) {
            continue;
          }
          if (typeof metaSig.slot === "number" && metaSig.slot <= launchSlot + 1) {
            bundleSet.add(buyer);
          } else {
            sniperSet.add(buyer);
          }
        }

        const bundleWallets = Array.from(bundleSet);
        const sniperWallets = Array.from(sniperSet).filter((w) => !bundleSet.has(w));
        const bundleCount = bundleWallets.length;
        const sniperCount = sniperWallets.length;

        const status =
          bundleCount >= 2
            ? "BUNDLED"
            : sniperCount >= 3 || bundleCount === 1
              ? "SNIPED"
              : "CLEAN";

        const headline =
          status === "BUNDLED"
            ? `${bundleCount} distinct wallets bought in launch Block 0–1 (coordinated bundle signal).`
            : status === "SNIPED"
              ? `${bundleCount + sniperCount} early wallet(s) entered within 30s of launch.`
              : "No multi-wallet Block-0 bundle or heavy 30s sniping detected.";

        bundle = {
          status,
          launchSlot,
          bundleCount,
          sniperCount,
          bundleWallets,
          sniperWallets,
          headline,
        };
      }
    }
  } catch {
    // Non-fatal
  }

  const payload: SecurityAuditPayload = {
    mint,
    metadata,
    lp,
    deployer,
    bundle,
  };

  return NextResponse.json(payload);
}
