import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { IMAGE_MIME_TYPES, saveUploadedFile } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const albumId = Number(formData.get("albumId"));
    const captionRaw = formData.get("caption");
    const caption = typeof captionRaw === "string" ? captionRaw.trim().slice(0, 255) : "";

    if (!Number.isInteger(albumId) || albumId <= 0) {
      return NextResponse.json({ success: false, error: "Invalid album ID" }, { status: 400 });
    }

    const album = await prisma.album.findUnique({
      where: { id: albumId },
      select: { id: true, userId: true },
    });
    if (!album) {
      return NextResponse.json({ success: false, error: "Album not found" }, { status: 404 });
    }
    if (album.userId !== auth.user.id) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const files = formData
      .getAll("photos")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (files.length === 0) {
      return NextResponse.json(
        { success: false, error: "Please select at least one photo to upload." },
        { status: 400 }
      );
    }

    const uploaded: Array<{
      id: number;
      albumId: number;
      filePath: string;
      caption: string;
      createdAt: string;
    }> = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const saved = await saveUploadedFile(
          file,
          `album/${auth.user.id}/${albumId}`,
          IMAGE_MIME_TYPES,
          10 * 1024 * 1024,
          "photo"
        );
        const photo = await prisma.albumPhoto.create({
          data: {
            albumId,
            filePath: saved.url,
            caption: caption || null,
          },
        });
        uploaded.push({
          id: photo.id,
          albumId: photo.albumId,
          filePath: photo.filePath,
          caption: photo.caption || "",
          createdAt: photo.createdAt.toISOString(),
        });
      } catch (fileErr) {
        errors.push(
          `${file.name}: ${fileErr instanceof Error ? fileErr.message : "Upload failed"}`
        );
      }
    }

    return NextResponse.json({
      success: uploaded.length > 0,
      uploaded,
      errors: errors.length > 0 ? errors : undefined,
      message:
        uploaded.length > 0
          ? `Uploaded ${uploaded.length} photo${uploaded.length === 1 ? "" : "s"}!`
          : "No photos could be uploaded.",
    });
  } catch (err) {
    console.error("Photo upload error:", err);
    return NextResponse.json({ success: false, error: "Upload failed" }, { status: 500 });
  }
}
