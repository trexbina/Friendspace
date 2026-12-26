import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

export async function POST(
  _req: NextRequest,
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
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, wallOwnerId: true, authorId: true, content: true },
    });
    if (!post) {
      return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    }

    const existing = await prisma.like.findUnique({
      where: { postId_userId: { postId, userId: auth.user.id } },
      select: { id: true },
    });

    let liked = false;
    if (existing) {
      await prisma.like.delete({ where: { id: existing.id } });
    } else {
      await prisma.like.create({ data: { postId, userId: auth.user.id } });
      liked = true;
      const recipientId = post.authorId || post.wallOwnerId;
      const snippet = post.content ? `: "${post.content.slice(0, 40)}${post.content.length > 40 ? "..." : ""}"` : "";
      await createNotification({
        userId: recipientId,
        actorId: auth.user.id,
        type: "like",
        referenceId: postId,
        postWallOwnerId: post.wallOwnerId,
        message: `${auth.user.fullName} liked your post${snippet}`,
      });
    }

    const likesCount = await prisma.like.count({ where: { postId } });
    return NextResponse.json({ success: true, liked, likesCount });
  } catch (err) {
    console.error("Toggle like error:", err);
    return NextResponse.json({ success: false, error: "Failed to toggle like" }, { status: 500 });
  }
}
