import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const profileUserId = Number(body.profileUserId);
    if (!Number.isInteger(profileUserId) || profileUserId <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid profileUserId" },
        { status: 400 }
      );
    }

    if (profileUserId === auth.user.id) {
      return NextResponse.json({ success: true, skipped: true });
    }

    await prisma.user.update({
      where: { id: profileUserId },
      data: { profileViews: { increment: 1 } },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { success: false, error: "Profile not found" },
      { status: 404 }
    );
  }
}
