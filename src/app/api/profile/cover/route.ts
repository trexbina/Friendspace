import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  IMAGE_MIME_TYPES,
  deleteUploadedFile,
  readUpload,
  saveUploadedFile,
} from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = await readUpload(formData, "cover_photo", auth.user.id);
    if (!file) {
      return NextResponse.json(
        { success: false, error: "No cover photo provided." },
        { status: 400 }
      );
    }

    const saved = await saveUploadedFile(
      file,
      "cover_photos",
      IMAGE_MIME_TYPES,
      15 * 1024 * 1024,
      `cover_${auth.user.id}`
    );

    const prev = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { coverPhoto: true },
    });

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { coverPhoto: saved.url },
    });

    if (prev?.coverPhoto) {
      await deleteUploadedFile(prev.coverPhoto);
    }

    return NextResponse.json({
      success: true,
      message: "Cover photo updated!",
      url: saved.url,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
