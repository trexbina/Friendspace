import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { deleteUploadedFile } from "@/lib/uploads";

export async function DELETE(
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
      select: { id: true, wallOwnerId: true, authorId: true, image: true, videoPath: true },
    });
    if (!post) {
      return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    }

    const canDelete =
      post.wallOwnerId === auth.user.id ||
      post.authorId === auth.user.id ||
      auth.user.role === "admin";
    if (!canDelete) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    await prisma.post.delete({ where: { id: postId } });
    if (post.videoPath) {
      await deleteUploadedFile(post.videoPath);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete post error:", err);
    return NextResponse.json({ success: false, error: "Failed to delete post" }, { status: 500 });
  }
}
