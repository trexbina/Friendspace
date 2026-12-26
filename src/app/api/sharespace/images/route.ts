import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { IMAGE_MIME_TYPES, readUpload, saveUploadedFile } from "@/lib/uploads";

export const runtime = "nodejs";

/** Stores one picture for the text of a Share Space. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const file = await readUpload(await req.formData(), "image", auth.user.id);
    if (!file) {
      return NextResponse.json({ success: false, error: "No image selected." }, { status: 400 });
    }
    const saved = await saveUploadedFile(
      file,
      `sharespace/${auth.user.id}/design`,
      IMAGE_MIME_TYPES,
      10 * 1024 * 1024,
      "text"
    );
    return NextResponse.json({ success: true, url: saved.url });
  } catch (err) {
    console.error("Share Space image error:", err);
    const message = err instanceof Error ? err.message : "Could not add the image.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
