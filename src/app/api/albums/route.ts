import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const userIdParam = req.nextUrl.searchParams.get("userId");
  const targetUserId = userIdParam ? Number(userIdParam) : auth.user.id;
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid userId" }, { status: 400 });
  }

  try {
    const owner = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, firstname: true, lastname: true },
    });
    if (!owner) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    let albums = await prisma.album.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { photos: true } } },
    });

    if (albums.length === 0) {
      const created = await prisma.album.create({
        data: {
          userId: targetUserId,
          title: "Timeline Photos",
          description: "Photos shared on your timeline.",
        },
        include: { _count: { select: { photos: true } } },
      });
      albums = [created];
    }

    return NextResponse.json({
      success: true,
      owner: {
        id: owner.id,
        fullName: `${owner.firstname} ${owner.lastname}`.trim(),
        isSelf: owner.id === auth.user.id,
      },
      albums: albums.map((a) => ({
        id: a.id,
        userId: a.userId,
        title: a.title,
        description: a.description || "",
        photoCount: a._count.photos,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Get albums error:", err);
    return NextResponse.json({ success: false, error: "Failed to load albums" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    if (!title || title.length > 255) {
      return NextResponse.json(
        { success: false, error: "Album title must be between 1 and 255 characters." },
        { status: 422 }
      );
    }
    if (description.length > 500) {
      return NextResponse.json(
        { success: false, error: "Description must be 500 characters or fewer." },
        { status: 422 }
      );
    }

    const album = await prisma.album.create({
      data: {
        userId: auth.user.id,
        title,
        description: description || null,
      },
    });

    return NextResponse.json({
      success: true,
      album: {
        id: album.id,
        userId: album.userId,
        title: album.title,
        description: album.description || "",
        photoCount: 0,
        createdAt: album.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Create album error:", err);
    return NextResponse.json({ success: false, error: "Failed to create album" }, { status: 500 });
  }
}
