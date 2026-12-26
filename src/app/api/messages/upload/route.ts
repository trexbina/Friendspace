import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { CHAT_MAX_BYTES } from "@/lib/chat-files";
import { CHAT_MIME_TYPES, readUpload, saveUploadedFile } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = await readUpload(formData, "file", auth.user.id);
    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided." }, { status: 400 });
    }

    const saved = await saveUploadedFile(
      file,
      "chat",
      CHAT_MIME_TYPES,
      CHAT_MAX_BYTES,
      `chat_${auth.user.id}`
    );

    return NextResponse.json({ success: true, path: saved.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
