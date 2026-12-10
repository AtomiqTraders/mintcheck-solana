import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size } = await params;
  const parsed = Number(size);
  const s = parsed === 180 || parsed === 192 || parsed === 512 ? parsed : 512;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#AB9FF2",
        }}
      >
        <svg width={s} height={s} viewBox="0 0 128 128" fill="none">
          <rect width="128" height="128" fill="#AB9FF2" />
          <path d="M34 38H53L65 76L81 38H96L73 94H55L34 38Z" fill="#141416" />
          <circle cx="91" cy="85" r="9" fill="#141416" />
        </svg>
      </div>
    ),
    { width: s, height: s }
  );
}
