import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      signedTxBase64?: string;
      network?: string;
    };

    const signedTxBase64 = (body.signedTxBase64 || "").trim();
    const network = body.network === "devnet" ? "devnet" : "mainnet-beta";

    if (!signedTxBase64) {
      return NextResponse.json(
        { error: "Missing signed transaction payload." },
        { status: 400 }
      );
    }

    const rpcUrl =
      network === "devnet"
        ? "https://api.devnet.solana.com"
        : process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "sendTransaction",
        params: [
          signedTxBase64,
          {
            encoding: "base64",
            preflightCommitment: "confirmed",
            maxRetries: 3,
          },
        ],
      }),
      cache: "no-store",
    });

    const json = (await res.json()) as {
      result?: string;
      error?: { message?: string };
    };

    if (!res.ok || json.error || !json.result) {
      return NextResponse.json(
        {
          error:
            json.error?.message ||
            `Solana RPC rejected transaction (HTTP ${res.status}). Check SOL balance for rent (~0.004 SOL).`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ signature: json.result, network });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to broadcast Safe Launch transaction.",
      },
      { status: 500 }
    );
  }
}
