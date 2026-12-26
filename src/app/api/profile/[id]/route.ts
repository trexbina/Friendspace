import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isUserOnline, parseCustomBios } from "@/lib/constants";
import { resolveAvatarUrl, resolveCoverUrl } from "@/lib/uploads";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid user ID" }, { status: 400 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: targetId },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        email: true,
        gender: true,
        birthdate: true,
        country: true,
        role: true,
        profilePic: true,
        coverPhoto: true,
        coverX: true,
        coverY: true,
        bio: true,
        profileViews: true,
        lastSeen: true,
      },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    let relationship: "self" | "friends" | "request_sent" | "request_received" | "none" =
      "none";
    if (user.id === auth.user.id) {
      relationship = "self";
    } else {
      const [u1, u2] = auth.user.id < user.id ? [auth.user.id, user.id] : [user.id, auth.user.id];
      const [friendship, sentReq, recvReq] = await Promise.all([
        prisma.friendship.findUnique({
          where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
          select: { id: true },
        }),
        prisma.friendRequest.findUnique({
          where: {
            senderId_receiverId: { senderId: auth.user.id, receiverId: user.id },
          },
          select: { status: true },
        }),
        prisma.friendRequest.findUnique({
          where: {
            senderId_receiverId: { senderId: user.id, receiverId: auth.user.id },
          },
          select: { status: true },
        }),
      ]);

      if (friendship) relationship = "friends";
      else if (sentReq?.status === "pending") relationship = "request_sent";
      else if (recvReq?.status === "pending") relationship = "request_received";
    }

    return NextResponse.json({
      success: true,
      profile: {
        id: user.id,
        firstname: user.firstname,
        lastname: user.lastname,
        fullName: `${user.firstname} ${user.lastname}`.trim(),
        email: user.email,
        gender: user.gender || "",
        birthdate: user.birthdate ? user.birthdate.toISOString().slice(0, 10) : "",
        country: user.country || "",
        role: user.role,
        avatarUrl: resolveAvatarUrl(user.profilePic),
        coverUrl: resolveCoverUrl(user.coverPhoto),
        coverX: user.coverX,
        coverY: user.coverY,
        customBios: parseCustomBios(user.bio),
        isOnline: isUserOnline(user.lastSeen),
        lastSeen: user.lastSeen ? user.lastSeen.toISOString() : null,
        relationship,
        ...(user.id === auth.user.id ? { profileViews: user.profileViews } : {}),
      },
    });
  } catch (err) {
    console.error("Get profile error:", err);
    return NextResponse.json({ success: false, error: "Server error" }, { status: 500 });
  }
}
