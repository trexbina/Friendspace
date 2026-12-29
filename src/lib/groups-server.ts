import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import {
  type ContentGroup,
  GROUP_DESCRIPTION_MAX,
  GROUP_NAME_MAX,
  type GroupDetail,
  type GroupPermission,
  type GroupSettings,
  type GroupStatus,
  type GroupSummary,
  rolePermissions,
  sanitizeRoles,
} from "./groups";
import { POST_NOTICES } from "./notifications";
import { shareSpaceFiles } from "./sharespace-server";
import { deleteUnusedThreadImages, threadImages } from "./threads-server";
import { deleteUploadedFile } from "./uploads";

export type Viewer = { id: number; role: string } | null;

export const groupError = (error: string, status = 400) =>
  NextResponse.json({ success: false, error }, { status });

/* ---------- Who may see and do what. Threads and Share Spaces all ask here. ---------- */

/** Select this next to `groupId` wherever a thread or page is loaded. */
export const contentGroupSelect = (viewerId: number | null) =>
  ({
    select: {
      id: true,
      name: true,
      isPrivate: true,
      roles: true,
      members: {
        where: { userId: viewerId ?? 0, status: "active" },
        select: { role: true },
      },
    },
  }) satisfies Prisma.GroupDefaultArgs;

export type ContentGroupRow = Prisma.GroupGetPayload<ReturnType<typeof contentGroupSelect>> | null;

export function toContentGroup(row: ContentGroupRow): ContentGroup | null {
  if (!row) return null;
  const role = row.members[0]?.role;
  return {
    id: row.id,
    name: row.name,
    isPrivate: row.isPrivate,
    isMember: role !== undefined,
    can: role === undefined ? [] : rolePermissions(sanitizeRoles(row.roles), role),
  };
}

/** Private groups are for members. Site admins can look, as with private Share Spaces. */
export const canReadGroup = (group: ContentGroup | null, viewer: Viewer): boolean =>
  !group || !group.isPrivate || group.isMember || viewer?.role === "admin";

/** Groups whose content this user may find in a list. */
export const readableGroups = (viewerId: number | null): Prisma.GroupWhereInput => ({
  OR: [
    { isPrivate: false },
    { members: { some: { userId: viewerId ?? 0, status: "active" } } },
  ],
});

/** A user's own threads or pages, except in a private group they are no longer in. */
export const ownWork = (userId: number) => ({
  userId,
  OR: [{ groupId: null }, { group: readableGroups(userId) }],
});

/** False for someone who left a private group, so notifications don't tell them what goes on. */
export async function stillReads(group: ContentGroup | null, userId: number): Promise<boolean> {
  if (!group?.isPrivate) return true;
  const row = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: group.id, userId } },
    select: { status: true },
  });
  return row?.status === "active";
}

const POSTING = {
  hasWall: { permission: "threads", name: "wall posts" },
  hasThreads: { permission: "threads", name: "threads" },
  hasSpaces: { permission: "spaces", name: "Share Spaces" },
} satisfies Record<string, { permission: GroupPermission; name: string }>;

/** The group a new post, thread or page goes into, null for none, or a message for the user. */
export async function postingGroup(
  raw: unknown,
  userId: number,
  kind: keyof typeof POSTING
): Promise<{ groupId: number | null } | { error: string }> {
  if (raw === null || raw === undefined || raw === "") return { groupId: null };
  const id = Number(raw);
  const group = Number.isInteger(id)
    ? await prisma.group.findFirst({
        where: { id, members: { some: { userId, status: "active" } } },
        select: {
          hasWall: true,
          hasThreads: true,
          hasSpaces: true,
          roles: true,
          members: { where: { userId }, select: { role: true } },
        },
      })
    : null;
  if (!group) return { error: "Join this group before you post in it." };
  const { permission, name } = POSTING[kind];
  if (!group[kind]) return { error: `This group does not use ${name}.` };
  if (!rolePermissions(sanitizeRoles(group.roles), group.members[0].role).includes(permission)) {
    return { error: `Your role in this group can't post ${name}.` };
  }
  return { groupId: id };
}

/** For a link to something the viewer can't see: the private group they could ask to join. */
export async function lockedGroupId(kind: "thread" | "page", id: number): Promise<number | null> {
  const row =
    kind === "thread"
      ? await prisma.thread.findUnique({ where: { id }, select: { groupId: true } })
      : await prisma.shareSpace.findUnique({ where: { id }, select: { groupId: true } });
  return row?.groupId ?? null;
}

/* ---------- The groups themselves ---------- */

const summarySelect = (viewerId: number | null) =>
  ({
    id: true,
    name: true,
    description: true,
    coverImage: true,
    coverPosition: true,
    isPrivate: true,
    hasWall: true,
    hasThreads: true,
    hasSpaces: true,
    roles: true,
    members: { where: { userId: viewerId ?? 0 }, select: { role: true, status: true } },
    _count: { select: { members: { where: { status: "active" } } } },
  }) satisfies Prisma.GroupSelect;

function toSummary(
  row: Prisma.GroupGetPayload<{ select: ReturnType<typeof summarySelect> }>
): GroupSummary {
  const { members, _count, roles, ...group } = row;
  const my = members[0];
  return {
    ...group,
    membersCount: _count.members,
    my: my
      ? {
          role: my.role,
          status: my.status as GroupStatus,
          can: my.status === "active" ? rolePermissions(sanitizeRoles(roles), my.role) : [],
        }
      : null,
  };
}

/** The viewer's own groups first, then the others. */
export async function listGroups(
  viewer: Viewer,
  words: string[],
  { isPrivate, onlyMine = false }: { isPrivate?: boolean; onlyMine?: boolean } = {}
): Promise<GroupSummary[]> {
  const viewerId = viewer?.id ?? null;
  const matches: Prisma.GroupWhereInput = {
    isPrivate,
    AND: words.map((word) => {
      const has = { contains: word, mode: "insensitive" as const };
      return { OR: [{ name: has }, { description: has }] };
    }),
  };
  const own = { members: { some: { userId: viewerId ?? 0 } } };
  const [mine, others] = await Promise.all([
    viewerId === null
      ? []
      : prisma.group.findMany({
          where: { AND: [matches, own] },
          orderBy: { id: "desc" },
          select: summarySelect(viewerId),
        }),
    onlyMine
      ? []
      : prisma.group.findMany({
          where: { AND: [matches, { NOT: own }] },
          orderBy: [{ members: { _count: "desc" } }, { id: "desc" }],
          take: 60,
          select: summarySelect(viewerId),
        }),
  ]);
  return [...mine, ...others].map(toSummary);
}

export async function getGroup(id: number, viewer: Viewer): Promise<GroupDetail | null> {
  const row = await prisma.group.findUnique({
    where: { id },
    select: summarySelect(viewer?.id ?? null),
  });
  if (!row) return null;
  const group = toSummary(row);
  const canRead = !group.isPrivate || group.my?.status === "active" || viewer?.role === "admin";
  return {
    ...group,
    canRead,
    roles: canRead ? sanitizeRoles(row.roles) : [],
    requestsCount: group.my?.can.includes("members")
      ? await prisma.groupMember.count({ where: { groupId: id, status: "requested" } })
      : 0,
  };
}

/** Throws an Error with a message for the user. */
export async function readGroupInput(req: NextRequest): Promise<GroupSettings> {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.replace(/\s+/g, " ").trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  if (!name) throw new Error("Please give the group a name.");
  if (name.length > GROUP_NAME_MAX) {
    throw new Error(`The name can have up to ${GROUP_NAME_MAX} characters.`);
  }
  if (description.length > GROUP_DESCRIPTION_MAX) {
    throw new Error(`The description can have up to ${GROUP_DESCRIPTION_MAX} characters.`);
  }
  const hasThreads = body.hasThreads === true;
  const hasSpaces = body.hasSpaces === true;
  // On unless it was switched off, as in groups made before there was a wall.
  const hasWall = body.hasWall !== false;
  if (!hasWall && !hasThreads && !hasSpaces) {
    throw new Error("Turn on the Wall, Threads or Share Spaces.");
  }
  return {
    name,
    description,
    hasWall,
    hasThreads,
    hasSpaces,
    // Only an explicit "public" opens a group.
    isPrivate: body.isPrivate !== false,
  };
}

/** Deletes a group with its posts, threads, pages and their files. */
export async function deleteGroup(id: number): Promise<void> {
  const [group, posts, threads, pages] = await Promise.all([
    prisma.group.findUnique({ where: { id }, select: { coverImage: true } }),
    prisma.post.findMany({
      where: { groupId: id },
      select: { id: true, image: true, videoPath: true },
    }),
    prisma.thread.findMany({
      where: { groupId: id },
      select: { id: true, userId: true, content: true, coverImage: true },
    }),
    prisma.shareSpace.findMany({
      where: { groupId: id },
      include: { attachments: { select: { filePath: true } } },
    }),
  ]);
  await prisma.$transaction([
    prisma.group.delete({ where: { id } }),
    prisma.notification.deleteMany({
      where: {
        OR: [
          { type: { startsWith: "group_" }, referenceId: id },
          { type: { in: POST_NOTICES }, referenceId: { in: posts.map((p) => p.id) } },
          { type: { startsWith: "thread_" }, referenceId: { in: threads.map((t) => t.id) } },
          { type: { startsWith: "share_" }, referenceId: { in: pages.map((p) => p.id) } },
        ],
      },
    }),
  ]);
  const files = [
    group?.coverImage ?? null,
    ...posts.flatMap((p) => [p.image, p.videoPath]),
    ...pages.flatMap(shareSpaceFiles),
  ];
  await Promise.all(files.map((url) => deleteUploadedFile(url)));
  for (const userId of new Set(threads.map((t) => t.userId))) {
    await deleteUnusedThreadImages(
      userId,
      threads.filter((t) => t.userId === userId).flatMap(threadImages)
    );
  }
}

/** Before an account is deleted: its groups go to an admin or the oldest member. */
export async function handOverGroups(userId: number): Promise<void> {
  const owned = await prisma.groupMember.findMany({
    where: { userId, role: "owner" },
    select: { groupId: true },
  });
  for (const { groupId } of owned) {
    const next = await prisma.groupMember.findFirst({
      where: { groupId, status: "active", userId: { not: userId } },
      // "admin" sorts before "member" and the ids of other roles.
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      select: { userId: true },
    });
    if (!next) await deleteGroup(groupId);
    else {
      await prisma.groupMember.update({
        where: { groupId_userId: { groupId, userId: next.userId } },
        data: { role: "owner" },
      });
    }
  }
}
