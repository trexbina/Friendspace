import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { areFriends, createNotification } from "@/lib/notifications";
import {
  IMAGE_MIME_TYPES,
  VIDEO_MIME_TYPES,
  resolveAvatarUrl,
  saveUploadedFile,
} from "@/lib/uploads";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const userIdParam = req.nextUrl.searchParams.get("userId");
    const scope = req.nextUrl.searchParams.get("scope") || "me";

    let whereClause = {};
    if (userIdParam) {
      const targetId = Number(userIdParam);
      if (!Number.isInteger(targetId) || targetId <= 0) {
        return NextResponse.json({ success: false, error: "Invalid userId" }, { status: 400 });
      }
      whereClause = { wallOwnerId: targetId };
    } else if (scope === "friends") {
      const links = await prisma.friendship.findMany({
        where: {
          OR: [{ user1Id: auth.user.id }, { user2Id: auth.user.id }],
        },
        select: { user1Id: true, user2Id: true },
      });
      const friendIds = links.map((l) =>
        l.user1Id === auth.user.id ? l.user2Id : l.user1Id
      );
      whereClause = {
        wallOwnerId: { in: [auth.user.id, ...friendIds] },
      };
    } else if (scope === "all") {
      whereClause = {};
    } else {
      whereClause = { wallOwnerId: auth.user.id };
    }

    const posts = await prisma.post.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
        wallOwner: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
          },
        },
        likes: {
          where: { userId: auth.user.id },
          select: { id: true },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    const formatted = posts.map((p) => ({
      id: p.id,
      wallOwnerId: p.wallOwnerId,
      wallOwnerName: `${p.wallOwner.firstname} ${p.wallOwner.lastname}`.trim(),
      authorId: p.authorId,
      authorName: `${p.author.firstname} ${p.author.lastname}`.trim(),
      authorAvatar: resolveAvatarUrl(p.author.profilePic),
      content: p.content,
      image: p.image,
      videoPath: p.videoPath,
      createdAt: p.createdAt.toISOString(),
      likesCount: p._count.likes,
      commentsCount: p._count.comments,
      liked: p.likes.length > 0,
    }));

    return NextResponse.json({ success: true, posts: formatted });
  } catch (err) {
    console.error("Get posts error:", err);
    return NextResponse.json({ success: false, error: "Failed to load posts" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const contentRaw = formData.get("content");
    const content = typeof contentRaw === "string" ? contentRaw.trim() : "";
    const targetRaw = formData.get("targetUserId");
    const wallOwnerId = targetRaw ? Number(targetRaw) : auth.user.id;

    if (!Number.isInteger(wallOwnerId) || wallOwnerId <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid target user." },
        { status: 400 }
      );
    }

    const imageEntry = formData.get("image");
    const videoEntry = formData.get("video");
    const imageFile = imageEntry instanceof File && imageEntry.size > 0 ? imageEntry : null;
    const videoFile = videoEntry instanceof File && videoEntry.size > 0 ? videoEntry : null;

    if (imageFile && videoFile) {
      return NextResponse.json(
        { success: false, error: "Please attach either an image or a video, not both." },
        { status: 400 }
      );
    }

    if (!content && !imageFile && !videoFile) {
      return NextResponse.json(
        { success: false, error: "Please write something or attach a photo/video." },
        { status: 400 }
      );
    }

    if (wallOwnerId !== auth.user.id) {
      const targetUser = await prisma.user.findUnique({
        where: { id: wallOwnerId },
        select: { id: true },
      });
      if (!targetUser) {
        return NextResponse.json(
          { success: false, error: "Target user not found." },
          { status: 404 }
        );
      }
      const isFriend = await areFriends(auth.user.id, wallOwnerId);
      if (!isFriend) {
        return NextResponse.json(
          { success: false, error: "You can only post on friends' walls." },
          { status: 403 }
        );
      }
    }

    let imageUrl: string | null = null;
    let videoUrl: string | null = null;

    if (imageFile) {
      const saved = await saveUploadedFile(
        imageFile,
        "post-image",
        IMAGE_MIME_TYPES,
        10 * 1024 * 1024,
        `post_${auth.user.id}`
      );
      imageUrl = saved.url;
    } else if (videoFile) {
      const saved = await saveUploadedFile(
        videoFile,
        "post-video",
        VIDEO_MIME_TYPES,
        50 * 1024 * 1024,
        `vid_${auth.user.id}`
      );
      videoUrl = saved.url;
    }

    const created = await prisma.post.create({
      data: {
        wallOwnerId,
        authorId: auth.user.id,
        content,
        image: imageUrl,
        videoPath: videoUrl,
      },
      include: {
        author: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
        wallOwner: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
          },
        },
      },
    });

    // Auto-save own timeline post images into "Timeline Photos" album
    if (imageUrl && wallOwnerId === auth.user.id) {
      try {
        let album = await prisma.album.findFirst({
          where: { userId: auth.user.id, title: "Timeline Photos" },
        });
        if (!album) {
          album = await prisma.album.create({
            data: {
              userId: auth.user.id,
              title: "Timeline Photos",
              description: "Photos shared on your timeline.",
            },
          });
        }
        await prisma.albumPhoto.create({
          data: {
            albumId: album.id,
            filePath: imageUrl,
            caption: content ? content.slice(0, 255) : null,
          },
        });
      } catch (albumErr) {
        console.warn("Timeline Photos auto-save skipped:", albumErr);
      }
    }

    if (wallOwnerId !== auth.user.id) {
      await createNotification({
        userId: wallOwnerId,
        actorId: auth.user.id,
        type: "posted",
        referenceId: created.id,
        postWallOwnerId: wallOwnerId,
        message: `${auth.user.fullName} posted on your wall`,
      });
    }

    return NextResponse.json({
      success: true,
      post: {
        id: created.id,
        wallOwnerId: created.wallOwnerId,
        wallOwnerName: `${created.wallOwner.firstname} ${created.wallOwner.lastname}`.trim(),
        authorId: created.authorId,
        authorName: `${created.author.firstname} ${created.author.lastname}`.trim(),
        authorAvatar: resolveAvatarUrl(created.author.profilePic),
        content: created.content,
        image: created.image,
        videoPath: created.videoPath,
        createdAt: created.createdAt.toISOString(),
        likesCount: 0,
        commentsCount: 0,
        liked: false,
      },
    });
  } catch (err) {
    console.error("Create post error:", err);
    const message = err instanceof Error ? err.message : "Failed to create post.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
