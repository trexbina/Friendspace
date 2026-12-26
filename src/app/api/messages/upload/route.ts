import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { IMAGE_MIME_TYPES, readUpload, saveUploadedFile } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = await readUpload(formData, "image", auth.user.id);
    if (!file) {
      return NextResponse.json({ success: false, error: "No image provided." }, { status: 400 });
    }

    const saved = await saveUploadedFile(
      file,
      "chat",
      IMAGE_MIME_TYPES,
      5 * 1024 * 1024,
      `chat_${auth.user.id}`
    );

    return NextResponse.json({ success: true, path: saved.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
