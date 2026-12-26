import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { AUDIO_MIME_TYPES, readUpload, saveUploadedFile } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = await readUpload(formData, "profileMusic", auth.user.id);
    if (!file) {
      return NextResponse.json({ success: false, error: "No audio file provided." }, { status: 400 });
    }

    const saved = await saveUploadedFile(
      file,
      "profile_music",
      AUDIO_MIME_TYPES,
      50 * 1024 * 1024,
      `music_${auth.user.id}`
    );

    return NextResponse.json({ success: true, musicPath: saved.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
