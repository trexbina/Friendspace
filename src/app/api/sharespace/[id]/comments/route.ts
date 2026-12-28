import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { talkBlock } from "@/lib/groups";
import { contentGroupSelect, stillReads, toContentGroup } from "@/lib/groups-server";
import { canViewShareSpace } from "@/lib/sharespace-server";
import { resolveAvatarUrl } from "@/lib/uploads";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const shareId = Number(id);
  if (!Number.isInteger(shareId) || shareId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid Share Space ID" }, { status: 400 });
  }

  const viewer = await getSessionUser();
  const share = await prisma.shareSpace.findUnique({
    where: { id: shareId },
    select: {
      id: true,
      userId: true,
      visibility: true,
      group: contentGroupSelect(viewer?.id ?? null),
    },
  });
  if (!share) {
    return NextResponse.json({ success: false, error: "Share Space not found" }, { status: 404 });
  }
  const allowed = await canViewShareSpace(
    share,
    viewer ? { id: viewer.id, role: viewer.role } : null
  );
  if (!allowed) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const comments = await prisma.shareSpaceComment.findMany({
    where: { shareSpaceId: shareId },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: { id: true, firstname: true, lastname: true, profilePic: true },
      },
    },
  });

  return NextResponse.json({
    success: true,
    comments: comments.map((c) => ({
      id: c.id,
      shareSpaceId: c.shareSpaceId,
      userId: c.userId,
      userName: `${c.user.firstname} ${c.user.lastname}`.trim(),
      userAvatar: resolveAvatarUrl(c.user.profilePic),
      commentText: c.commentText,
      createdAt: c.createdAt.toISOString(),
    })),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const shareId = Number(id);
  if (!Number.isInteger(shareId) || shareId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid Share Space ID" }, { status: 400 });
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

    const share = await prisma.shareSpace.findUnique({
      where: { id: shareId },
      select: {
        id: true,
        userId: true,
        visibility: true,
        allowComments: true,
        title: true,
        group: contentGroupSelect(auth.user.id),
      },
    });
    if (!share) {
      return NextResponse.json({ success: false, error: "Share Space not found" }, { status: 404 });
    }
    const allowed = await canViewShareSpace(share, {
      id: auth.user.id,
      role: auth.user.role,
    });
    if (!allowed) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }
    const group = toContentGroup(share.group);
    const blocked = talkBlock(group);
    if (blocked) {
      return NextResponse.json(
        { success: false, error: blocked },
        { status: 403 }
      );
    }
    if (!share.allowComments && share.userId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: "Comments are disabled on this Share Space." },
        { status: 403 }
      );
    }

    const created = await prisma.shareSpaceComment.create({
      data: {
        shareSpaceId: shareId,
        userId: auth.user.id,
        commentText: commentText.slice(0, 1500),
      },
      include: {
        user: {
          select: { id: true, firstname: true, lastname: true, profilePic: true },
        },
      },
    });

    if (await stillReads(group, share.userId)) await createNotification({
      userId: share.userId,
      actorId: auth.user.id,
      type: "share_comment",
      referenceId: shareId,
      message: `${auth.user.fullName} commented on your Share Space: "${share.title.slice(0, 45)}"`,
    });

    return NextResponse.json({
      success: true,
      comment: {
        id: created.id,
        shareSpaceId: created.shareSpaceId,
        userId: created.userId,
        userName: `${created.user.firstname} ${created.user.lastname}`.trim(),
        userAvatar: resolveAvatarUrl(created.user.profilePic),
        commentText: created.commentText,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("ShareSpace comment POST error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to post comment" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const shareId = Number(id);
  const commentId = Number(req.nextUrl.searchParams.get("commentId"));
  if (!Number.isInteger(shareId) || !Number.isInteger(commentId)) {
    return NextResponse.json({ success: false, error: "Invalid ID" }, { status: 400 });
  }

  const comment = await prisma.shareSpaceComment.findUnique({
    where: { id: commentId },
    include: {
      shareSpace: {
        select: { userId: true, visibility: true, group: contentGroupSelect(auth.user.id) },
      },
    },
  });
  if (
    !comment ||
    comment.shareSpaceId !== shareId ||
    !(await canViewShareSpace(comment.shareSpace, auth.user))
  ) {
    return NextResponse.json({ success: false, error: "Comment not found" }, { status: 404 });
  }
  if (
    comment.userId !== auth.user.id &&
    comment.shareSpace.userId !== auth.user.id &&
    !toContentGroup(comment.shareSpace.group)?.can.includes("moderate") &&
    auth.user.role !== "admin"
  ) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await prisma.shareSpaceComment.delete({ where: { id: commentId } });
  return NextResponse.json({ success: true });
}
