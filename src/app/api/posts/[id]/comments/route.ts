import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { talkBlock } from "@/lib/groups";
import { stillReads } from "@/lib/groups-server";
import { createNotification } from "@/lib/notifications";
import { postForViewer } from "@/lib/posts-server";
import { resolveAvatarUrl } from "@/lib/uploads";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const postId = Number(id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid post ID" }, { status: 400 });
  }

  try {
    if (!(await postForViewer(postId, await getSessionUser()))) {
      return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    }
    const comments = await prisma.comment.findMany({
      where: { postId },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      comments: comments.map((c) => ({
        id: c.id,
        postId: c.postId,
        userId: c.userId,
        userName: `${c.user.firstname} ${c.user.lastname}`.trim(),
        userAvatar: resolveAvatarUrl(c.user.profilePic),
        commentText: c.commentText,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Get comments error:", err);
    return NextResponse.json({ success: false, error: "Failed to load comments" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const postId = Number(id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid post ID" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const commentText =
      typeof body.commentText === "string" ? body.commentText.trim() : "";
    if (!commentText) {
      return NextResponse.json(
        { success: false, error: "Comment cannot be empty." },
        { status: 400 }
      );
    }

    const post = await postForViewer(postId, auth.user);
    if (!post) {
      return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    }
    const blocked = talkBlock(post.group);
    if (blocked) return NextResponse.json({ success: false, error: blocked }, { status: 403 });

    const created = await prisma.comment.create({
      data: {
        postId,
        userId: auth.user.id,
        commentText: commentText.slice(0, 1000),
      },
      include: {
        user: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
      },
    });

    // Notify post author / wall owner and other distinct commenters
    const recipientIds = new Set<number>();
    if (post.authorId !== auth.user.id) recipientIds.add(post.authorId);
    if (post.wallOwnerId !== auth.user.id) recipientIds.add(post.wallOwnerId);

    const otherCommenters = await prisma.comment.findMany({
      where: { postId, userId: { not: auth.user.id } },
      distinct: ["userId"],
      select: { userId: true },
    });
    for (const row of otherCommenters) {
      recipientIds.add(row.userId);
    }

    for (const recipientId of recipientIds) {
      if (!(await stillReads(post.group, recipientId))) continue;
      const isOwner = recipientId === post.authorId || recipientId === post.wallOwnerId;
      await createNotification({
        userId: recipientId,
        actorId: auth.user.id,
        type: "comment",
        referenceId: postId,
        post,
        message: isOwner
          ? `${auth.user.fullName} commented on your post`
          : `${auth.user.fullName} also commented on a post you commented on`,
      });
    }

    return NextResponse.json({
      success: true,
      comment: {
        id: created.id,
        postId: created.postId,
        userId: created.userId,
        userName: `${created.user.firstname} ${created.user.lastname}`.trim(),
        userAvatar: resolveAvatarUrl(created.user.profilePic),
        commentText: created.commentText,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Add comment error:", err);
    return NextResponse.json({ success: false, error: "Failed to add comment" }, { status: 500 });
  }
}
