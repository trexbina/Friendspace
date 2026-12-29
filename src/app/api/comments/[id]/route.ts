import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { postForViewer } from "@/lib/posts-server";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const commentId = Number(id);
  if (!Number.isInteger(commentId) || commentId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid comment ID" }, { status: 400 });
  }

  try {
    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    const post = comment && (await postForViewer(comment.postId, auth.user));
    if (!comment || !post) {
      return NextResponse.json({ success: false, error: "Comment not found" }, { status: 404 });
    }

    const canDelete =
      comment.userId === auth.user.id ||
      post.wallOwnerId === auth.user.id ||
      post.group?.can.includes("moderate") ||
      auth.user.role === "admin";
    if (!canDelete) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    await prisma.comment.delete({ where: { id: commentId } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete comment error:", err);
    return NextResponse.json({ success: false, error: "Failed to delete comment" }, { status: 500 });
  }
}
