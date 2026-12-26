import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { deleteUploadedFile, isStoredUpload } from "@/lib/uploads";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const photoId = Number(id);
  if (!Number.isInteger(photoId) || photoId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid photo ID" }, { status: 400 });
  }

  try {
    const photo = await prisma.albumPhoto.findUnique({
      where: { id: photoId },
      include: { album: { select: { userId: true } } },
    });
    if (!photo) {
      return NextResponse.json({ success: false, error: "Photo not found" }, { status: 404 });
    }
    if (photo.album.userId !== auth.user.id) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    await prisma.albumPhoto.delete({ where: { id: photoId } });
    // Only remove physical file if it was uploaded to an album
    if (isStoredUpload(photo.filePath, "album")) {
      await deleteUploadedFile(photo.filePath);
    }

    return NextResponse.json({ success: true, message: "Photo deleted." });
  } catch (err) {
    console.error("Delete photo error:", err);
    return NextResponse.json({ success: false, error: "Failed to delete photo" }, { status: 500 });
  }
}
