import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const now = Date.now();
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

    const [totalUsers, totalPosts, totalReports, activeLogRows, newUsersThisWeek] =
      await Promise.all([
        prisma.user.count(),
        prisma.post.count(),
        prisma.report.count({ where: { status: "pending" } }),
        prisma.loginLog.findMany({
          where: { loginTime: { gte: dayAgo } },
          distinct: ["userId"],
          select: { userId: true },
        }),
        prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      ]);

    return NextResponse.json({
      success: true,
      message: "",
      data: {
        totalUsers,
        totalPosts,
        totalReports,
        activeToday: activeLogRows.length,
        newUsersThisWeek,
      },
    });
  } catch (err) {
    console.error("Admin overview error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load overview.", data: null },
      { status: 500 }
    );
  }
}
