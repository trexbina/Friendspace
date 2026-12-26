import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const grouped = await prisma.message.groupBy({
      by: ["senderId"],
      where: { receiverId: auth.user.id, isRead: false },
      _count: { id: true },
    });

    let unreadTotal = 0;
    const bySender: Record<string, number> = {};
    for (const row of grouped) {
      unreadTotal += row._count.id;
      bySender[String(row.senderId)] = row._count.id;
    }

    return NextResponse.json({ success: true, unreadTotal, bySender });
  } catch (err) {
    console.error("Unread count error:", err);
    return NextResponse.json({ success: false, unreadTotal: 0, bySender: {} }, { status: 500 });
  }
}
