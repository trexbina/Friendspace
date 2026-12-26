import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { deleteUploadDir, deleteUploadedFile, isStoredUpload } from "@/lib/uploads";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const albumId = Number(id);
  if (!Number.isInteger(albumId) || albumId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid album ID" }, { status: 400 });
  }

  try {
    const album = await prisma.album.findUnique({
      where: { id: albumId },
      include: {
        photos: {
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!album) {
      return NextResponse.json({ success: false, error: "Album not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      album: {
        id: album.id,
        userId: album.userId,
        title: album.title,
        description: album.description || "",
        createdAt: album.createdAt.toISOString(),
      },
      photos: album.photos.map((p) => ({
        id: p.id,
        albumId: p.albumId,
        filePath: p.filePath,
        caption: p.caption || "",
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Get album error:", err);
    return NextResponse.json({ success: false, error: "Failed to load album" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const albumId = Number(id);
  if (!Number.isInteger(albumId) || albumId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid album ID" }, { status: 400 });
  }

  try {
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

    const count = await prisma.album.count({ where: { userId: auth.user.id } });
    if (count <= 1) {
      return NextResponse.json(
        { success: false, error: "You must keep at least one album." },
        { status: 422 }
      );
    }

    const photos = await prisma.albumPhoto.findMany({
      where: { albumId },
      select: { filePath: true },
    });
    await prisma.album.delete({ where: { id: albumId } });
    // Timeline photos still belong to their posts, so only album uploads go.
    await Promise.all(
      photos
        .filter((p) => isStoredUpload(p.filePath, "album"))
        .map((p) => deleteUploadedFile(p.filePath))
    );
    await deleteUploadDir(`album/${auth.user.id}/${albumId}`);

    const remaining = await prisma.album.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { photos: true } } },
    });

    return NextResponse.json({
      success: true,
      message: "Album deleted.",
      albums: remaining.map((a) => ({
        id: a.id,
        userId: a.userId,
        title: a.title,
        description: a.description || "",
        photoCount: a._count.photos,
        createdAt: a.createdAt.toISOString(),
      })),
      selectedAlbumId: remaining[0]?.id ?? null,
    });
  } catch (err) {
    console.error("Delete album error:", err);
    return NextResponse.json({ success: false, error: "Failed to delete album" }, { status: 500 });
  }
}
