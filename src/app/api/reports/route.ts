import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { ALLOWED_REPORT_REASONS } from "@/lib/constants";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const postId = Number(body.postId);
    const reason = typeof body.reason === "string" ? body.reason.trim().toLowerCase() : "";

    if (!Number.isInteger(postId) || postId <= 0) {
      return NextResponse.json({ success: false, error: "Invalid post ID" }, { status: 400 });
    }
    if (!ALLOWED_REPORT_REASONS.has(reason)) {
      return NextResponse.json({ success: false, error: "Invalid report reason" }, { status: 400 });
    }

    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, wallOwnerId: true, authorId: true },
    });
    if (!post) {
      return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    }

    const existing = await prisma.report.findUnique({
      where: {
        reporterId_reportedPostId: {
          reporterId: auth.user.id,
          reportedPostId: postId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "You have already reported this post." },
        { status: 409 }
      );
    }

    await prisma.report.create({
      data: {
        reporterId: auth.user.id,
        reportedUserId: post.authorId || post.wallOwnerId,
        reportedPostId: postId,
        reason,
        status: "pending",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Post reported. Thank you for helping keep FriendSpace safe.",
    });
  } catch (err) {
    console.error("Report post error:", err);
    return NextResponse.json({ success: false, error: "Failed to submit report" }, { status: 500 });
  }
}
