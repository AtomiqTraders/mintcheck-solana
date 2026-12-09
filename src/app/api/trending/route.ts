import { NextResponse, connection } from "next/server";
import { fetchTrendingSolanaTokens } from "@/lib/coingecko";

export async function GET() {
  await connection();
  try {
    const data = await fetchTrendingSolanaTokens();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load trending tokens",
      },
      { status: 500 }
    );
  }
}
