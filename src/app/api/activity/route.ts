import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { buildNotificationTarget } from "@/lib/notifications";
import { resolveAvatarUrl } from "@/lib/uploads";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const limitParam = Number(req.nextUrl.searchParams.get("limit") || 50);
  const limit = Math.min(Math.max(Number.isFinite(limitParam) ? limitParam : 50, 1), 100);

  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        actor: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
      },
    });

    const postRefIds = Array.from(
      new Set(
        notifications
          .filter(
            (n) =>
              n.referenceId &&
              ["like", "comment", "tag", "posted"].includes(n.type)
          )
          .map((n) => n.referenceId as number)
      )
    );

    const postOwnerMap = new Map<number, number>();
    if (postRefIds.length > 0) {
      const posts = await prisma.post.findMany({
        where: { id: { in: postRefIds } },
        select: { id: true, wallOwnerId: true },
      });
      for (const p of posts) {
        postOwnerMap.set(p.id, p.wallOwnerId);
      }
    }

    const items = notifications.map((n) => ({
      id: n.id,
      type: n.type,
      message: n.message,
      createdAt: n.createdAt.toISOString(),
      isRead: n.isRead,
      referenceId: n.referenceId,
      actor: {
        id: n.actor.id,
        name: `${n.actor.firstname} ${n.actor.lastname}`.trim(),
        profilePic: resolveAvatarUrl(n.actor.profilePic),
      },
      target: buildNotificationTarget(
        n,
        n.referenceId ? postOwnerMap.get(n.referenceId) ?? null : null
      ),
    }));

    const unreadCount = await prisma.notification.count({
      where: { userId: auth.user.id, isRead: false },
    });

    return NextResponse.json({ success: true, data: items, unreadCount });
  } catch (err) {
    console.error("Activity GET error:", err);
    return NextResponse.json({ success: false, error: "Failed to load activity" }, { status: 500 });
  }
}
