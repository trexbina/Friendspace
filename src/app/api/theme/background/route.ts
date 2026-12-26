import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { IMAGE_MIME_TYPES, saveUploadedFile } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("backgroundImage");
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: "No file provided." }, { status: 400 });
    }

    const saved = await saveUploadedFile(
      file,
      "background_images",
      IMAGE_MIME_TYPES,
      20 * 1024 * 1024,
      `bg_${auth.user.id}`
    );

    return NextResponse.json({ success: true, imagePath: saved.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
