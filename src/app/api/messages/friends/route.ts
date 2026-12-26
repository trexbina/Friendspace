import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isUserOnline } from "@/lib/constants";
import { resolveAvatarUrl } from "@/lib/uploads";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const links = await prisma.friendship.findMany({
      where: {
        OR: [{ user1Id: auth.user.id }, { user2Id: auth.user.id }],
      },
      include: {
        user1: {
          select: { id: true, firstname: true, lastname: true, profilePic: true, lastSeen: true },
        },
        user2: {
          select: { id: true, firstname: true, lastname: true, profilePic: true, lastSeen: true },
        },
      },
    });

    const friends = links
      .map((l) => (l.user1Id === auth.user.id ? l.user2 : l.user1))
      .sort((a, b) =>
        `${a.firstname} ${a.lastname}`.localeCompare(`${b.firstname} ${b.lastname}`)
      )
      .map((u) => ({
        userId: u.id,
        fullName: `${u.firstname} ${u.lastname}`.trim(),
        avatarUrl: resolveAvatarUrl(u.profilePic),
        lastSeen: u.lastSeen ? u.lastSeen.toISOString() : null,
        isOnline: isUserOnline(u.lastSeen),
      }));

    return NextResponse.json({ success: true, friends });
  } catch (err) {
    console.error("Message friends error:", err);
    return NextResponse.json({ success: false, error: "Failed to load friends" }, { status: 500 });
  }
}
