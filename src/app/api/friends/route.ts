import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isUserOnline } from "@/lib/constants";
import { createNotification } from "@/lib/notifications";
import { resolveAvatarUrl } from "@/lib/uploads";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const action = req.nextUrl.searchParams.get("action") || "friends";
  try {
    if (action === "friends") {
      const userIdParam = req.nextUrl.searchParams.get("userId");
      const targetUserId = userIdParam ? Number(userIdParam) : auth.user.id;
      if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        return NextResponse.json({ success: false, error: "Invalid userId" }, { status: 400 });
      }

      const links = await prisma.friendship.findMany({
        where: {
          OR: [{ user1Id: targetUserId }, { user2Id: targetUserId }],
        },
        include: {
          user1: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
              email: true,
              profilePic: true,
              lastSeen: true,
            },
          },
          user2: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
              email: true,
              profilePic: true,
              lastSeen: true,
            },
          },
        },
      });

      const friends = links
        .map((l) => (l.user1Id === targetUserId ? l.user2 : l.user1))
        .sort((a, b) =>
          `${a.firstname} ${a.lastname}`.localeCompare(`${b.firstname} ${b.lastname}`)
        )
        .map((u) => ({
          id: u.id,
          firstname: u.firstname,
          lastname: u.lastname,
          fullName: `${u.firstname} ${u.lastname}`.trim(),
          email: u.email,
          avatarUrl: resolveAvatarUrl(u.profilePic),
          isOnline: isUserOnline(u.lastSeen),
          lastSeen: u.lastSeen ? u.lastSeen.toISOString() : null,
        }));

      return NextResponse.json({ success: true, friends });
    }

    if (action === "requests") {
      const reqs = await prisma.friendRequest.findMany({
        where: { receiverId: auth.user.id, status: "pending" },
        orderBy: { createdAt: "desc" },
        include: {
          sender: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
              email: true,
              profilePic: true,
            },
          },
        },
      });

      return NextResponse.json({
        success: true,
        requests: reqs.map((r) => ({
          requestId: r.id,
          senderId: r.sender.id,
          firstname: r.sender.firstname,
          lastname: r.sender.lastname,
          fullName: `${r.sender.firstname} ${r.sender.lastname}`.trim(),
          email: r.sender.email,
          avatarUrl: resolveAvatarUrl(r.sender.profilePic),
        })),
      });
    }

    if (action === "outgoing") {
      const reqs = await prisma.friendRequest.findMany({
        where: { senderId: auth.user.id, status: "pending" },
        select: { receiverId: true },
      });
      return NextResponse.json({
        success: true,
        receiverIds: reqs.map((r) => r.receiverId),
      });
    }

    if (action === "search") {
      const q = (req.nextUrl.searchParams.get("q") || "").trim();
      if (!q) {
        return NextResponse.json({ success: true, users: [] });
      }

      const [users, friendships, sentReqs, recvReqs] = await Promise.all([
        prisma.user.findMany({
          where: {
            id: { not: auth.user.id },
            status: "active",
            // Every word must match, so a full name works too.
            AND: q.split(/\s+/).slice(0, 6).map((word) => {
              const has = { contains: word, mode: "insensitive" as const };
              return { OR: [{ firstname: has }, { lastname: has }, { email: has }] };
            }),
          },
          take: 25,
          select: {
            id: true,
            firstname: true,
            lastname: true,
            email: true,
            profilePic: true,
            lastSeen: true,
          },
        }),
        prisma.friendship.findMany({
          where: { OR: [{ user1Id: auth.user.id }, { user2Id: auth.user.id }] },
          select: { user1Id: true, user2Id: true },
        }),
        prisma.friendRequest.findMany({
          where: { senderId: auth.user.id, status: "pending" },
          select: { receiverId: true },
        }),
        prisma.friendRequest.findMany({
          where: { receiverId: auth.user.id, status: "pending" },
          select: { senderId: true },
        }),
      ]);

      const friendSet = new Set(
        friendships.map((f) => (f.user1Id === auth.user.id ? f.user2Id : f.user1Id))
      );
      const sentSet = new Set(sentReqs.map((r) => r.receiverId));
      const recvSet = new Set(recvReqs.map((r) => r.senderId));

      return NextResponse.json({
        success: true,
        users: users.map((u) => ({
          id: u.id,
          firstname: u.firstname,
          lastname: u.lastname,
          fullName: `${u.firstname} ${u.lastname}`.trim(),
          email: u.email,
          avatarUrl: resolveAvatarUrl(u.profilePic),
          isOnline: isUserOnline(u.lastSeen),
          relationship: friendSet.has(u.id)
            ? "friends"
            : sentSet.has(u.id)
            ? "request_sent"
            : recvSet.has(u.id)
            ? "request_received"
            : "none",
        })),
      });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("Friends GET error:", err);
    return NextResponse.json({ success: false, error: "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const type = typeof body.type === "string" ? body.type : "";
    const targetId = Number(body.userId);

    if (!Number.isInteger(targetId) || targetId <= 0 || targetId === auth.user.id) {
      return NextResponse.json({ success: false, error: "Invalid target user." }, { status: 400 });
    }

    const [u1, u2] = auth.user.id < targetId ? [auth.user.id, targetId] : [targetId, auth.user.id];

    if (type === "send_request") {
      const existingFriend = await prisma.friendship.findUnique({
        where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
      });
      if (existingFriend) {
        return NextResponse.json({ success: false, error: "Already friends." }, { status: 409 });
      }
      const existingReq = await prisma.friendRequest.findFirst({
        where: {
          OR: [
            { senderId: auth.user.id, receiverId: targetId },
            { senderId: targetId, receiverId: auth.user.id },
          ],
        },
      });
      if (existingReq) {
        return NextResponse.json(
          { success: false, error: "A friend request already exists." },
          { status: 409 }
        );
      }

      const created = await prisma.friendRequest.create({
        data: { senderId: auth.user.id, receiverId: targetId, status: "pending" },
      });
      await createNotification({
        userId: targetId,
        actorId: auth.user.id,
        type: "friend_request",
        referenceId: created.id,
        message: `${auth.user.fullName} sent you a friend request`,
      });
      return NextResponse.json({ success: true, message: "Friend request sent!" });
    }

    if (type === "cancel_request") {
      await prisma.friendRequest.deleteMany({
        where: { senderId: auth.user.id, receiverId: targetId },
      });
      return NextResponse.json({ success: true, message: "Friend request cancelled." });
    }

    if (type === "accept") {
      const pending = await prisma.friendRequest.findUnique({
        where: {
          senderId_receiverId: { senderId: targetId, receiverId: auth.user.id },
        },
      });
      if (!pending) {
        return NextResponse.json(
          { success: false, error: "Friend request not found." },
          { status: 404 }
        );
      }

      await prisma.$transaction([
        prisma.friendship.upsert({
          where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
          update: {},
          create: { user1Id: u1, user2Id: u2 },
        }),
        prisma.friendRequest.deleteMany({
          where: {
            OR: [
              { senderId: targetId, receiverId: auth.user.id },
              { senderId: auth.user.id, receiverId: targetId },
            ],
          },
        }),
      ]);

      await createNotification({
        userId: targetId,
        actorId: auth.user.id,
        type: "friend_accept",
        referenceId: auth.user.id,
        message: `${auth.user.fullName} accepted your friend request`,
      });

      return NextResponse.json({ success: true, message: "Friend request accepted!" });
    }

    if (type === "decline") {
      await prisma.friendRequest.deleteMany({
        where: { senderId: targetId, receiverId: auth.user.id },
      });
      return NextResponse.json({ success: true, message: "Friend request declined." });
    }

    if (type === "unfriend") {
      await prisma.$transaction([
        prisma.friendship.deleteMany({
          where: { user1Id: u1, user2Id: u2 },
        }),
        prisma.friendRequest.deleteMany({
          where: {
            OR: [
              { senderId: auth.user.id, receiverId: targetId },
              { senderId: targetId, receiverId: auth.user.id },
            ],
          },
        }),
      ]);
      return NextResponse.json({ success: true, message: "Removed from friends." });
    }

    return NextResponse.json({ success: false, error: "Invalid action type." }, { status: 400 });
  } catch (err) {
    console.error("Friends POST error:", err);
    return NextResponse.json({ success: false, error: "Server error" }, { status: 500 });
  }
}
