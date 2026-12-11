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

function buildInitializeMint2Ix(
  mint: PublicKey,
  decimals: number,
  mintAuthority: PublicKey
): TransactionInstruction {
  // Layout: [20 (u8), decimals (u8), mintAuthority (32B), freezeAuthorityOption (u8 = 0 None)]
  const data = new Uint8Array(35);
  data[0] = 20;
  data[1] = decimals & 0xff;
  data.set(mintAuthority.toBytes(), 2);
  data[34] = 0; // COption::None -> Freeze authority disabled at Block 0

  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [{ pubkey: mint, isSigner: false, isWritable: true }],
    data: Buffer.from(data),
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
    data: Buffer.from([1]), // CreateIdempotent
  });
}

function buildMintToIx(
  mint: PublicKey,
  destinationAta: PublicKey,
  mintAuthority: PublicKey,
  rawAmount: bigint
): TransactionInstruction {
  const data = new Uint8Array(9);
  const view = new DataView(data.buffer);
  data[0] = 7; // MintTo
  view.setBigUint64(1, rawAmount, true);

  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: mint, isSigner: false, isWritable: true },
      { pubkey: destinationAta, isSigner: false, isWritable: true },
      { pubkey: mintAuthority, isSigner: true, isWritable: false },
    ],
    data: Buffer.from(data),
  });
}

function buildRevokeMintAuthorityIx(
  mint: PublicKey,
  currentAuthority: PublicKey
): TransactionInstruction {
  // Layout: [6 (SetAuthority), 0 (AuthorityType::MintTokens), 0 (COption::None)]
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

    const rpcUrl = getRpcUrl(network);
    const payer = new PublicKey(payerStr);
    const mintKeypair = await Keypair.generate();
    const mint = mintKeypair.publicKey;

    const [ata] = await PublicKey.findProgramAddress(
      [payer.toBytes(), TOKEN_PROGRAM_ID.toBytes(), mint.toBytes()],
      ASSOCIATED_TOKEN_PROGRAM_ID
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

    const memo = `VETO_SAFE_LAUNCH|${symbol}|${name}|SUPPLY:${supplyStr}|MINT_REVOKED|FREEZE_NONE`;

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
      txBase64: Buffer.from(serialized).toString("base64"),
      blockhash: bhVal.blockhash,
      lastValidBlockHeight: bhVal.lastValidBlockHeight ?? null,
      network,
      estimatedSol: Number((Number(rentLamports) + 2_050_000) / 1_000_000_000),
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
