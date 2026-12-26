import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { UPLOAD_RULES, blobEnabled } from "@/lib/uploads";
import { UPLOAD_PURPOSES } from "@/lib/upload-purposes";

export const runtime = "nodejs";

/** Tells the browser whether to upload directly to Vercel Blob. */
export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  return NextResponse.json({ enabled: blobEnabled(), userId: auth.user.id });
}

/** Issues a short-lived token limited to one path, file type and size. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = (await req.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const purpose = UPLOAD_PURPOSES.find((p) =>
          pathname.startsWith(`uploads/${auth.user.id}/${p}/`)
        );
        if (!purpose || pathname.includes("..")) throw new Error("Invalid upload destination.");
        const rule = UPLOAD_RULES[purpose];
        return {
          allowedContentTypes: [...rule.mimes.keys()],
          maximumSizeInBytes: rule.maxBytes,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("Blob upload error:", err);
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
