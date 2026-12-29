import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { POST_NOTICES } from "@/lib/notifications";
import { postForViewer } from "@/lib/posts-server";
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
    const post = await postForViewer(postId, auth.user);
    if (!post) {
      return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    }

    const canDelete =
      post.wallOwnerId === auth.user.id ||
      post.authorId === auth.user.id ||
      post.group?.can.includes("moderate") ||
      auth.user.role === "admin";
    if (!canDelete) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    await prisma.$transaction([
      prisma.post.delete({ where: { id: postId } }),
      prisma.notification.deleteMany({
        where: { type: { in: POST_NOTICES }, referenceId: postId },
      }),
    ]);
    // A picture on a person's wall can also be in their album.
    if (post.group) await deleteUploadedFile(post.image);
    if (post.videoPath) {
      await deleteUploadedFile(post.videoPath);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete post error:", err);
    return NextResponse.json({ success: false, error: "Failed to delete post" }, { status: 500 });
  }
}
