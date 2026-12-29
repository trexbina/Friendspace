import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { getGroup, postingGroup } from "@/lib/groups-server";
import { areFriends, createNotification } from "@/lib/notifications";
import { feedPostInclude, toFeedPost } from "@/lib/posts-server";
import { parseId } from "@/lib/threads-server";
import {
  IMAGE_MIME_TYPES,
  VIDEO_MIME_TYPES,
  readUpload,
  saveUploadedFile,
} from "@/lib/uploads";

const failed = (error: string, status: number) =>
  NextResponse.json({ success: false, error }, { status });

const listPosts = async (where: Prisma.PostWhereInput, viewerId: number | null) =>
  NextResponse.json({
    success: true,
    posts: (
      await prisma.post.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 100,
        include: feedPostInclude(viewerId),
      })
    ).map(toFeedPost),
  });

/** The wall of a group. Everyone can read that of a public group. */
async function groupWall(raw: string) {
  try {
    const viewer = await getSessionUser();
    const id = parseId(raw);
    const group = id === null ? null : await getGroup(id, viewer);
    if (!group?.canRead) return failed("Group not found.", 404);
    return await listPosts({ groupId: group.id }, viewer?.id ?? null);
  } catch (err) {
    console.error("Group wall error:", err);
    return failed("Failed to load posts", 500);
  }
}

export async function GET(req: NextRequest) {
  const groupParam = req.nextUrl.searchParams.get("group");
  if (groupParam !== null) return groupWall(groupParam);

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const userIdParam = req.nextUrl.searchParams.get("userId");
    const scope = req.nextUrl.searchParams.get("scope") || "me";

    let whereClause: Prisma.PostWhereInput;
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

    // Group posts stay in their group.
    return await listPosts({ ...whereClause, groupId: null }, auth.user.id);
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

    const place = await postingGroup(formData.get("groupId"), auth.user.id, "hasWall");
    if ("error" in place) return failed(place.error, 403);
    const { groupId } = place;
    if (groupId !== null && wallOwnerId !== auth.user.id) {
      return failed("Post on a person's wall or in a group, not both.", 400);
    }

    if (!Number.isInteger(wallOwnerId) || wallOwnerId <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid target user." },
        { status: 400 }
      );
    }

    const imageFile = await readUpload(formData, "image", auth.user.id);
    const videoFile = await readUpload(formData, "video", auth.user.id);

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
        groupId,
      },
      include: feedPostInclude(auth.user.id),
    });

    // Auto-save own timeline post images into "Timeline Photos" album, which others can see
    if (imageUrl && wallOwnerId === auth.user.id && groupId === null) {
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
        post: created,
        message: `${auth.user.fullName} posted on your wall`,
      });
    }

    return NextResponse.json({ success: true, post: toFeedPost(created) });
  } catch (err) {
    console.error("Create post error:", err);
    const message = err instanceof Error ? err.message : "Failed to create post.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
