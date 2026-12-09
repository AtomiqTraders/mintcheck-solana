import { NextRequest } from "next/server";
import {
  GET as baseGET,
  POST as basePOST,
  OPTIONS as baseOPTIONS,
} from "../route";

export const OPTIONS = baseOPTIONS;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ mint: string }> }
) {
  const { mint } = await params;
  const url = new URL(req.url);
  url.searchParams.set("mint", decodeURIComponent(mint));
  return baseGET(new NextRequest(url, { headers: req.headers }));
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ mint: string }> }
) {
  const { mint } = await params;
  const url = new URL(req.url);
  url.searchParams.set("mint", decodeURIComponent(mint));
  const body = await req.text();
  return basePOST(
    new NextRequest(url, {
      method: "POST",
      headers: req.headers,
      body,
    })
  );
}
