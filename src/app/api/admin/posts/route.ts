import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const posts = await prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        author: { select: { id: true, firstname: true, lastname: true } },
        _count: { select: { likes: true, comments: true } },
      },
    });

    return NextResponse.json({
      success: true,
      message: "",
      data: {
        posts: posts.map((p) => ({
          id: p.id,
          authorId: p.authorId,
          author: `${p.author.firstname} ${p.author.lastname}`.trim(),
          content: p.content,
          image: p.image,
          likes: p._count.likes,
          comments: p._count.comments,
          createdAt: p.createdAt.toISOString(),
        })),
      },
    });
  } catch (err) {
    console.error("Admin posts GET error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load posts.", data: null },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const postId = Number(body.postId);
    const content = typeof body.content === "string" ? body.content.trim() : "";

    if (!Number.isInteger(postId) || postId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid post ID.", data: null },
        { status: 400 }
      );
    }

    await prisma.post.update({ where: { id: postId }, data: { content } });
    return NextResponse.json({
      success: true,
      message: "Post updated.",
      data: { postId, content },
    });
  } catch (err) {
    console.error("Admin posts PATCH error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to update post.", data: null },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const postId = Number(req.nextUrl.searchParams.get("postId"));
    if (!Number.isInteger(postId) || postId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid post ID.", data: null },
        { status: 400 }
      );
    }

    await prisma.post.delete({ where: { id: postId } });
    return NextResponse.json({
      success: true,
      message: "Post deleted.",
      data: { postId },
    });
  } catch (err) {
    console.error("Admin posts DELETE error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to delete post.", data: null },
      { status: 500 }
    );
  }
}
