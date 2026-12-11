import { NextRequest, NextResponse } from "next/server";

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof Blob)) {
      return NextResponse.json(
        { error: "Please select an image file to upload." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be under 4 MB." },
        { status: 400 }
      );
    }

    const mime = file.type || "image/png";
    if (!mime.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files (PNG, JPG, WebP, GIF) are supported." },
        { status: 400 }
      );
    }

    const ext =
      mime === "image/webp"
        ? "webp"
        : mime === "image/jpeg"
          ? "jpg"
          : mime === "image/gif"
            ? "gif"
            : "png";
    const filename = `veto-token.${ext}`;

    // 1. Optional Pinata IPFS if PINATA_JWT is configured in Vercel
    const pinataJwt = process.env.PINATA_JWT?.trim();
    if (pinataJwt) {
      const pinForm = new FormData();
      pinForm.append("file", file, filename);
      const pinRes = await fetch(
        "https://api.pinata.cloud/pinning/pinFileToIPFS",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${pinataJwt}` },
          body: pinForm,
          cache: "no-store",
        }
      );
      if (pinRes.ok) {
        const pinJson = (await pinRes.json()) as { IpfsHash?: string };
        if (pinJson.IpfsHash) {
          return NextResponse.json({
            url: `https://gateway.pinata.cloud/ipfs/${pinJson.IpfsHash}`,
          });
        }
      }
    }

    // 2. Free permanent HTTPS hosting via catbox.moe (short URLs fit Metaplex 200-char URI cap)
    const catForm = new FormData();
    catForm.append("reqtype", "fileupload");
    catForm.append("fileToUpload", file, filename);

    const catRes = await fetch("https://catbox.moe/user/api.php", {
      method: "POST",
      body: catForm,
      cache: "no-store",
    });

    const catText = (await catRes.text()).trim();
    if (catRes.ok && catText.startsWith("https://")) {
      return NextResponse.json({ url: catText });
    }

    return NextResponse.json(
      {
        error:
          "Image host is temporarily busy. Try again in a moment or pick an emblem below.",
      },
      { status: 502 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to upload token image.",
      },
      { status: 500 }
    );
  }
}
