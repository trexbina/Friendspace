import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import {
  type GroupMemberItem,
  type GroupStatus,
  isStaff,
  rolePermissions,
  sanitizeRoles,
} from "@/lib/groups";
import { getGroup, groupError } from "@/lib/groups-server";
import { createNotification } from "@/lib/notifications";
import { parseId } from "@/lib/threads-server";
import { resolveAvatarUrl } from "@/lib/uploads";

type Context = { params: Promise<{ id: string }> };

/** Members for everyone who can see inside. Invites and requests only for who can answer them. */
export async function GET(_req: NextRequest, context: Context) {
  const viewer = await getSessionUser();
  const id = parseId((await context.params).id);
  const group = id === null ? null : await getGroup(id, viewer);
  if (!group?.canRead) return groupError("Group not found.", 404);
  const rows = await prisma.groupMember.findMany({
    where: { groupId: group.id, ...(!group.my?.can.includes("members") && { status: "active" }) },
    orderBy: { createdAt: "asc" },
    take: 1000,
    select: {
      role: true,
      status: true,
      user: { select: { id: true, firstname: true, lastname: true, profilePic: true } },
    },
  });
  const members: GroupMemberItem[] = rows.map((r) => ({
    id: r.user.id,
    fullName: `${r.user.firstname} ${r.user.lastname}`.trim(),
    avatarUrl: resolveAvatarUrl(r.user.profilePic),
    role: r.role,
    status: r.status as GroupStatus,
  }));
  return NextResponse.json({ success: true, members });
}

/**
 * For yourself: join (or accept an invite), leave (or take back a request, or decline).
 * With a userId, for roles that can manage members: invite, approve, remove. For the owner: role.
 */
export async function POST(req: NextRequest, context: Context) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const me = auth.user;
  const id = parseId((await context.params).id);
  const group = id === null ? null : await getGroup(id, me);
  if (!group) return groupError("Group not found.", 404);
  const groupId = group.id;
  const body = await req.json().catch(() => null);
  const action = body?.action;
  const { my } = group;

  const done = async () => NextResponse.json({ success: true, group: await getGroup(groupId, me) });
  const row = (userId: number) => ({ groupId_userId: { groupId, userId } });
  const notify = (
    userId: number,
    type: "group_invite" | "group_request" | "group_accept",
    message: string
  ) => createNotification({ userId, actorId: me.id, type, referenceId: groupId, message });
  const clearNotices = (userId: number) =>
    prisma.notification.deleteMany({
      where: { referenceId: groupId, type: "group_request", actorId: userId },
    });

  try {
    if (action === "join") {
      if (my?.status === "active" || my?.status === "requested") return done();
      const status = my?.status === "invited" || !group.isPrivate ? "active" : "requested";
      await prisma.groupMember.upsert({
        where: row(me.id),
        create: { groupId, userId: me.id, role: "member", status },
        update: { status, createdAt: new Date() },
      });
      if (status === "requested") {
        const { roles } = await prisma.group.findUniqueOrThrow({
          where: { id: groupId },
          select: { roles: true },
        });
        const answering = sanitizeRoles(roles).filter((r) => r.can.includes("members"));
        const managers = await prisma.groupMember.findMany({
          where: {
            groupId,
            status: "active",
            role: { in: ["owner", ...answering.map((r) => r.id)] },
          },
          select: { userId: true },
        });
        // Asking again after taking it back should not pile up notices.
        await clearNotices(me.id);
        await Promise.all(
          managers.map((m) =>
            notify(m.userId, "group_request", `${me.fullName} asks to join your group "${group.name}"`)
          )
        );
      }
      return done();
    }

    if (action === "leave") {
      if (my?.role === "owner") {
        return groupError("Make someone else the owner first, or delete the group.");
      }
      await prisma.groupMember.deleteMany({ where: { groupId, userId: me.id } });
      await clearNotices(me.id);
      return done();
    }

    if (!my?.can.includes("members")) {
      return groupError("Your role in this group can't do this.", 403);
    }
    const userId = parseId(String(body?.userId));
    if (userId === null || userId === me.id) return groupError("Invalid request.");
    const target = await prisma.groupMember.findUnique({ where: row(userId) });

    if (action === "invite") {
      if (target?.status === "active" || target?.status === "invited") return done();
      const person = await prisma.user.findFirst({
        where: { id: userId, status: "active" },
        select: { id: true },
      });
      if (!person) return groupError("This person was not found.", 404);
      // Someone who already asked to join is simply let in.
      const status = target?.status === "requested" ? "active" : "invited";
      await prisma.groupMember.upsert({
        where: row(userId),
        create: { groupId, userId, role: "member", status },
        update: { status, createdAt: new Date() },
      });
      if (status === "active") {
        await clearNotices(userId);
        await notify(userId, "group_accept", `${me.fullName} accepted you into "${group.name}"`);
      } else {
        await notify(userId, "group_invite", `${me.fullName} invited you to the group "${group.name}"`);
      }
      return done();
    }

    if (!target) return groupError("This person is not in the group.", 404);

    if (action === "approve") {
      // Only a request that still waits: an invite is for the person to accept.
      const { count } = await prisma.groupMember.updateMany({
        where: { groupId, userId, status: "requested" },
        data: { status: "active", createdAt: new Date() },
      });
      if (count > 0) {
        await clearNotices(userId);
        await notify(userId, "group_accept", `${me.fullName} accepted you into "${group.name}"`);
      }
      return done();
    }

    if (action === "remove") {
      const staff = target.status === "active" && isStaff(rolePermissions(group.roles, target.role));
      if (target.role === "owner" || (staff && my.role !== "owner")) {
        return groupError("Only the owner can remove someone who helps to run the group.", 403);
      }
      await prisma.groupMember.deleteMany({ where: { groupId, userId, role: target.role } });
      await clearNotices(userId);
      await prisma.notification.deleteMany({
        where: { userId, referenceId: groupId, type: "group_invite" },
      });
      return done();
    }

    if (action === "role") {
      if (my.role !== "owner") return groupError("Only the owner can do this.", 403);
      if (target.status !== "active") return groupError("This person has not joined yet.");
      if (body.role === "owner") {
        await prisma.$transaction([
          prisma.groupMember.update({ where: row(me.id), data: { role: "admin" } }),
          prisma.groupMember.update({ where: row(userId), data: { role: "owner" } }),
        ]);
      } else if (group.roles.some((r) => r.id === body.role)) {
        await prisma.groupMember.update({ where: row(userId), data: { role: body.role } });
      } else return groupError("Invalid request.");
      return done();
    }
    return groupError("Invalid request.");
  } catch (err) {
    console.error("Group members error:", err);
    return groupError("Something went wrong. Please try again.", 500);
  }
}
