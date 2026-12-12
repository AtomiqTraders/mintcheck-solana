import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB
const BUCKET = "logos";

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

    const mime = file.type || "image/webp";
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
    const shortId = `${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const filename = `${shortId}.${ext}`;

    // 1. Primary: Supabase Storage (auto-creates public 'logos' bucket if needed)
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const bytes = Buffer.from(await file.arrayBuffer());

      let uploadRes = await supabase.storage
        .from(BUCKET)
        .upload(filename, bytes, {
          contentType: mime,
          cacheControl: "31536000",
          upsert: false,
        });

      // If bucket doesn't exist yet, create it as public and retry once
      if (uploadRes.error) {
        await supabase.storage
          .createBucket(BUCKET, {
            public: true,
            fileSizeLimit: MAX_BYTES,
            allowedMimeTypes: [
              "image/webp",
              "image/png",
              "image/jpeg",
              "image/gif",
            ],
          })
          .catch(() => {});

        uploadRes = await supabase.storage
          .from(BUCKET)
          .upload(filename, bytes, {
            contentType: mime,
            cacheControl: "31536000",
            upsert: false,
          });
      }

      if (!uploadRes.error) {
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
        if (data?.publicUrl) {
          return NextResponse.json({ url: data.publicUrl });
        }
      }
    }

    // 2. Fallback: Pinata IPFS if PINATA_JWT is configured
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

    // 3. Last fallback: catbox.moe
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
