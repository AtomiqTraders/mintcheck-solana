import { NextResponse } from "next/server";
import { ACTION_HEADERS } from "@/lib/blinkHeaders";

export async function GET() {
  return NextResponse.json(
    {
      rules: [
        {
          pathPattern: "/api/actions/**",
          apiPath: "/api/actions/**",
        },
        {
          pathPattern: "/check/*",
          apiPath: "/api/actions/check?mint=*",
        },
      ],
    },
    { headers: ACTION_HEADERS }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTION_HEADERS });
}
