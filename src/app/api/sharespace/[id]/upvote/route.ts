import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { talkBlock } from "@/lib/groups";
import { contentGroupSelect, stillReads, toContentGroup } from "@/lib/groups-server";
import { canViewShareSpace } from "@/lib/sharespace-server";

export async function POST(
  _req: NextRequest,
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
    const share = await prisma.shareSpace.findUnique({
      where: { id: shareId },
      select: { id: true, userId: true, visibility: true, title: true, group: contentGroupSelect(auth.user.id) },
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
      return NextResponse.json({ success: false, error: blocked }, { status: 403 });
    }

    const existing = await prisma.shareSpaceUpvote.findUnique({
      where: { shareSpaceId_userId: { shareSpaceId: shareId, userId: auth.user.id } },
      select: { id: true },
    });

    let upvoted = false;
    if (existing) {
      await prisma.shareSpaceUpvote.delete({ where: { id: existing.id } });
    } else {
      await prisma.shareSpaceUpvote.create({
        data: { shareSpaceId: shareId, userId: auth.user.id },
      });
      upvoted = true;
      if (await stillReads(group, share.userId)) await createNotification({
        userId: share.userId,
        actorId: auth.user.id,
        type: "share_upvote",
        referenceId: shareId,
        message: `${auth.user.fullName} upvoted your Share Space: "${share.title.slice(0, 45)}"`,
      });
    }

    const upvotesCount = await prisma.shareSpaceUpvote.count({
      where: { shareSpaceId: shareId },
    });
    return NextResponse.json({ success: true, upvoted, upvotesCount });
  } catch (err) {
    console.error("ShareSpace upvote error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to toggle upvote" },
      { status: 500 }
    );
  }
}
