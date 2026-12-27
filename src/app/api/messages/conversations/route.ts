import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isUserOnline } from "@/lib/constants";
import { resolveAvatarUrl } from "@/lib/uploads";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const messages = await prisma.message.findMany({
      where: {
        OR: [{ senderId: auth.user.id }, { receiverId: auth.user.id }],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 500,
    });

    const latestByPartner = new Map<
      number,
      {
        lastMessageText: string;
        lastMessageImage: string | null;
        lastMessageFile: string | null;
        lastMessageTime: string;
        lastSenderId: number;
        unreadCount: number;
      }
    >();

    for (const m of messages) {
      const partnerId = m.senderId === auth.user.id ? m.receiverId : m.senderId;
      const existing = latestByPartner.get(partnerId);
      const isUnread = m.receiverId === auth.user.id && !m.isRead;
      if (!existing) {
        latestByPartner.set(partnerId, {
          lastMessageText: m.messageText,
          lastMessageImage: m.imagePath,
          lastMessageFile: m.fileName,
          lastMessageTime: m.createdAt.toISOString(),
          lastSenderId: m.senderId,
          unreadCount: isUnread ? 1 : 0,
        });
      } else if (isUnread) {
        existing.unreadCount += 1;
      }
    }

    const partnerIds = Array.from(latestByPartner.keys());
    if (partnerIds.length === 0) {
      return NextResponse.json({ success: true, userId: auth.user.id, conversations: [] });
    }

    const users = await prisma.user.findMany({
      where: { id: { in: partnerIds } },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        profilePic: true,
        lastSeen: true,
      },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    const conversations = partnerIds
      .map((partnerId) => {
        const u = userMap.get(partnerId);
        const meta = latestByPartner.get(partnerId);
        if (!u || !meta) return null;
        return {
          userId: u.id,
          fullName: `${u.firstname} ${u.lastname}`.trim(),
          avatarUrl: resolveAvatarUrl(u.profilePic),
          lastSeen: u.lastSeen ? u.lastSeen.toISOString() : null,
          isOnline: isUserOnline(u.lastSeen),
          ...meta,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort(
        (a, b) =>
          new Date(b.lastMessageTime).getTime() -
          new Date(a.lastMessageTime).getTime()
      );

    return NextResponse.json({ success: true, userId: auth.user.id, conversations });
  } catch (err) {
    console.error("Conversations error:", err);
    return NextResponse.json({ success: false, error: "Failed to load conversations" }, { status: 500 });
  }
}
