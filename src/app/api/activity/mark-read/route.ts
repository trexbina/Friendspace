import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    if (body.markAll) {
      const result = await prisma.notification.updateMany({
        where: { userId: auth.user.id, isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true, updated: result.count });
    }

    const ids: number[] = Array.isArray(body.notificationIds)
      ? body.notificationIds.map((x: unknown) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];

    if (ids.length === 0) {
      return NextResponse.json({ success: true, updated: 0 });
    }

    const result = await prisma.notification.updateMany({
      where: { userId: auth.user.id, id: { in: ids } },
      data: { isRead: true },
    });

    return NextResponse.json({ success: true, updated: result.count });
  } catch (err) {
    console.error("Mark read error:", err);
    return NextResponse.json({ success: false, error: "Failed to update" }, { status: 500 });
  }
}
