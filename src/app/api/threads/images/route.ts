import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { threadError } from "@/lib/threads-server";
import { UPLOAD_RULES, readUpload, saveUploadedFile } from "@/lib/uploads";

export const runtime = "nodejs";

/** Stores one picture for the text or the cover of a thread. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const file = await readUpload(await req.formData(), "image", auth.user.id);
    if (!file) return threadError("No picture selected.");
    const { mimes, maxBytes } = UPLOAD_RULES.threads;
    const saved = await saveUploadedFile(file, `threads/${auth.user.id}`, mimes, maxBytes, "image");
    return NextResponse.json({ success: true, url: saved.url });
  } catch (err) {
    console.error("Thread image error:", err);
    return threadError(err instanceof Error ? err.message : "Could not add the picture.");
  }
}
