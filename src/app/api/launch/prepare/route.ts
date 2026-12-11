import { NextRequest, NextResponse } from "next/server";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { isValidSolanaAddress } from "@/lib/solana";

const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
);
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
);
const METAPLEX_PROGRAM_ID = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s"
);
const SYSVAR_RENT_PUBKEY = new PublicKey(
  "SysvarRent111111111111111111111111111111111"
);
const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

const MINT_SIZE = 82;
const MAX_U64 = BigInt("18446744073709551615");

function getRpcUrl(network: "mainnet-beta" | "devnet") {
  if (network === "devnet") return "https://api.devnet.solana.com";
  return process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
}

async function rpcCall(rpcUrl: string, method: string, params: unknown[]) {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const json = (await res.json()) as {
    result?: unknown;
    error?: { message?: string };
  };
  if (json.error) throw new Error(json.error.message || "Solana RPC error");
  return json.result;
}

function encodeBorshString(str: string): Buffer {
  const bytes = Buffer.from(str, "utf8");
  const len = Buffer.alloc(4);
  len.writeUInt32LE(bytes.length, 0);
  return Buffer.concat([len, bytes]);
}

function buildCompactMetadataUri(
  origin: string,
  fields: {
    name: string;
    symbol: string;
    description: string;
    imageUrl: string;
    emoji: string;
    bg: string;
    website: string;
    twitter: string;
    telegram: string;
    discord: string;
  }
): string {
  const base = `${origin}/api/launch/meta`;
  const params = new URLSearchParams();
  params.set("n", fields.name);
  params.set("s", fields.symbol);

  const tryAdd = (k: string, v: string) => {
    if (!v) return;
    params.set(k, v);
    if (`${base}?${params.toString()}`.length > 198) {
      params.delete(k);
    }
  };

  if (fields.imageUrl) {
    tryAdd("i", fields.imageUrl);
  } else {
    tryAdd("bg", fields.bg);
    tryAdd("e", fields.emoji);
  }
  tryAdd("w", fields.website);
  tryAdd("x", fields.twitter);
  tryAdd("t", fields.telegram);
  tryAdd("dc", fields.discord);

  if (fields.description) {
    let desc = fields.description;
    while (desc.length > 0) {
      params.set("d", desc);
      if (`${base}?${params.toString()}`.length <= 198) break;
      params.delete("d");
      desc = desc.slice(0, Math.max(0, desc.length - 12)).trim();
    }
  }

  return `${base}?${params.toString()}`.slice(0, 200);
}

function buildInitializeMint2Ix(
  mint: PublicKey,
  decimals: number,
  mintAuthority: PublicKey
): TransactionInstruction {
  const data = Buffer.alloc(35);
  data[0] = 20;
  data[1] = decimals & 0xff;
  Buffer.from(mintAuthority.toBytes()).copy(data, 2);
  data[34] = 0; // Freeze authority = None from Block 0

  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [{ pubkey: mint, isSigner: false, isWritable: true }],
    data,
  });
}

function buildCreateMetadataV3Ix(params: {
  metadataPda: PublicKey;
  mint: PublicKey;
  mintAuthority: PublicKey;
  payer: PublicKey;
  name: string;
  symbol: string;
  uri: string;
}): TransactionInstruction {
  const sellerFeeBps = Buffer.alloc(2);
  sellerFeeBps.writeUInt16LE(0, 0);

  const creatorsLen = Buffer.alloc(4);
  creatorsLen.writeUInt32LE(1, 0);

  const data = Buffer.concat([
    Buffer.from([33]), // CreateMetadataAccountV3
    encodeBorshString(params.name),
    encodeBorshString(params.symbol),
    encodeBorshString(params.uri),
    sellerFeeBps,
    Buffer.from([1]), // creators: Some
    creatorsLen,
    Buffer.from(params.payer.toBytes()),
    Buffer.from([1, 100]), // verified = true, share = 100
    Buffer.from([0]), // collection: None
    Buffer.from([0]), // uses: None
    Buffer.from([0]), // isMutable = false (IMMUTABLE ON-CHAIN)
    Buffer.from([0]), // collectionDetails: None
  ]);

  return new TransactionInstruction({
    programId: METAPLEX_PROGRAM_ID,
    keys: [
      { pubkey: params.metadataPda, isSigner: false, isWritable: true },
      { pubkey: params.mint, isSigner: false, isWritable: false },
      { pubkey: params.mintAuthority, isSigner: true, isWritable: false },
      { pubkey: params.payer, isSigner: true, isWritable: true },
      { pubkey: params.payer, isSigner: true, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    ],
    data,
  });
}

function buildCreateAtaIdempotentIx(
  payer: PublicKey,
  ata: PublicKey,
  owner: PublicKey,
  mint: PublicKey
): TransactionInstruction {
  return new TransactionInstruction({
    programId: ASSOCIATED_TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: ata, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: false },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: Buffer.from([1]),
  });
}

function buildMintToIx(
  mint: PublicKey,
  destinationAta: PublicKey,
  mintAuthority: PublicKey,
  rawAmount: bigint
): TransactionInstruction {
  const data = Buffer.alloc(9);
  data[0] = 7;
  data.writeBigUInt64LE(rawAmount, 1);

  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: mint, isSigner: false, isWritable: true },
      { pubkey: destinationAta, isSigner: false, isWritable: true },
      { pubkey: mintAuthority, isSigner: true, isWritable: false },
    ],
    data,
  });
}

function buildRevokeMintAuthorityIx(
  mint: PublicKey,
  currentAuthority: PublicKey
): TransactionInstruction {
  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: mint, isSigner: false, isWritable: true },
      { pubkey: currentAuthority, isSigner: true, isWritable: false },
    ],
    data: Buffer.from([6, 0, 0]),
  });
}

function buildMemoIx(payer: PublicKey, memo: string): TransactionInstruction {
  return new TransactionInstruction({
    programId: MEMO_PROGRAM_ID,
    keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
    data: Buffer.from(memo, "utf8"),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      payer?: string;
      name?: string;
      symbol?: string;
      description?: string;
      imageUrl?: string;
      emoji?: string;
      bg?: string;
      website?: string;
      twitter?: string;
      telegram?: string;
      discord?: string;
      supply?: string | number;
      decimals?: number;
      network?: string;
    };

    const payerStr = (body.payer || "").trim();
    const name = (body.name || "").trim().slice(0, 32);
    const symbol = (body.symbol || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9._-]/g, "")
      .slice(0, 10);
    const decimals = Number(body.decimals ?? 6);
    const network: "mainnet-beta" | "devnet" =
      body.network === "devnet" ? "devnet" : "mainnet-beta";

    if (!isValidSolanaAddress(payerStr)) {
      return NextResponse.json(
        { error: "Connect a valid Solana wallet address first." },
        { status: 400 }
      );
    }
    if (!name || !symbol) {
      return NextResponse.json(
        { error: "Token name and ticker symbol are required." },
        { status: 400 }
      );
    }
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 9) {
      return NextResponse.json(
        { error: "Decimals must be an integer between 0 and 9." },
        { status: 400 }
      );
    }

    const supplyStr = String(body.supply ?? "").replace(/[,_\s]/g, "");
    if (!/^\d+$/.test(supplyStr) || supplyStr === "0") {
      return NextResponse.json(
        { error: "Total supply must be a positive whole number." },
        { status: 400 }
      );
    }

    const rawAmount = BigInt(supplyStr + "0".repeat(decimals));
    if (rawAmount <= BigInt(0) || rawAmount > MAX_U64) {
      return NextResponse.json(
        {
          error:
            "Supply × 10^decimals exceeds Solana's u64 limit. Lower supply or decimals (e.g. 1,000,000,000 with 6 decimals).",
        },
        { status: 400 }
      );
    }

    const origin = req.nextUrl.origin || "https://mintcheck-solana.vercel.app";
    const metadataUri = buildCompactMetadataUri(origin, {
      name,
      symbol,
      description: (body.description || "").trim().slice(0, 140),
      imageUrl: (body.imageUrl || "").trim().slice(0, 140),
      emoji: (body.emoji || "").trim().slice(0, 4),
      bg: (body.bg || "6B5CE7").replace(/[^0-9a-fA-F]/g, "").slice(0, 6) || "6B5CE7",
      website: (body.website || "").trim().slice(0, 80),
      twitter: (body.twitter || "").trim().slice(0, 80),
      telegram: (body.telegram || "").trim().slice(0, 80),
      discord: (body.discord || "").trim().slice(0, 80),
    });

    const rpcUrl = getRpcUrl(network);
    const payer = new PublicKey(payerStr);
    const mintKeypair = await Keypair.generate();
    const mint = mintKeypair.publicKey;

    const [ata] = await PublicKey.findProgramAddress(
      [
        Buffer.from(payer.toBytes()),
        Buffer.from(TOKEN_PROGRAM_ID.toBytes()),
        Buffer.from(mint.toBytes()),
      ],
      ASSOCIATED_TOKEN_PROGRAM_ID
    );

    const [metadataPda] = await PublicKey.findProgramAddress(
      [
        Buffer.from("metadata"),
        Buffer.from(METAPLEX_PROGRAM_ID.toBytes()),
        Buffer.from(mint.toBytes()),
      ],
      METAPLEX_PROGRAM_ID
    );

    const [rentRaw, bhRaw] = await Promise.all([
      rpcCall(rpcUrl, "getMinimumBalanceForRentExemption", [MINT_SIZE]),
      rpcCall(rpcUrl, "getLatestBlockhash", [{ commitment: "confirmed" }]),
    ]);

    const rentLamports = BigInt(Number(rentRaw || 1_461_600));
    const bhVal = (
      bhRaw as {
        value?: { blockhash?: string; lastValidBlockHeight?: number };
      } | null
    )?.value;

    if (!bhVal?.blockhash) {
      throw new Error("Could not fetch recent Solana blockhash.");
    }

    const memo = `VETO_SAFE_LAUNCH|${symbol}|${name}|SUPPLY:${supplyStr}|MINT_REVOKED|FREEZE_NONE|IMMUTABLE`;

    const tx = new Transaction({
      feePayer: payer,
      blockhash: bhVal.blockhash as never,
      lastValidBlockHeight: bhVal.lastValidBlockHeight ?? 0,
    }).add(
      SystemProgram.createAccount({
        fromPubkey: payer,
        newAccountPubkey: mint,
        lamports: rentLamports,
        space: MINT_SIZE,
        programId: TOKEN_PROGRAM_ID,
      }),
      buildInitializeMint2Ix(mint, decimals, payer),
      buildCreateMetadataV3Ix({
        metadataPda,
        mint,
        mintAuthority: payer,
        payer,
        name,
        symbol,
        uri: metadataUri,
      }),
      buildCreateAtaIdempotentIx(payer, ata, payer, mint),
      buildMintToIx(mint, ata, payer, rawAmount),
      buildRevokeMintAuthorityIx(mint, payer),
      buildMemoIx(payer, memo)
    );

    await tx.partialSign(mintKeypair);

    const serialized = await tx.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });

    return NextResponse.json({
      mintAddress: mint.toBase58(),
      ataAddress: ata.toBase58(),
      metadataPda: metadataPda.toBase58(),
      metadataUri,
      txBase64: Buffer.from(serialized).toString("base64"),
      blockhash: bhVal.blockhash,
      lastValidBlockHeight: bhVal.lastValidBlockHeight ?? null,
      network,
      memo,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to prepare Safe Launch transaction.",
      },
      { status: 500 }
    );
  }
}
