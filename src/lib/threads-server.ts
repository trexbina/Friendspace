import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import type { ContentGroup } from "./groups";
import { type Viewer, canReadGroup, contentGroupSelect, toContentGroup } from "./groups-server";
import { lockFiles, unlockFiles } from "./group-files";
import { prisma } from "./prisma";
import {
  THREAD_MAX_JSON,
  THREAD_MAX_TEXT,
  isExampleImage,
  isThreadImageUrl,
  sanitizeThreadDoc,
  threadDocImages,
  threadDocText,
} from "./thread-doc";
import {
  THREAD_TITLE_MAX,
  THREAD_TOPICS,
  ThreadAuthor,
  ThreadCommentItem,
  ThreadDetail,
  ThreadSummary,
  VoteCounts,
  VoteValue,
  sanitizeThreadDesign,
  threadHotRank,
} from "./threads";
import { deleteUploadedFile, isOwnThreadImage, isStoredUpload, resolveAvatarUrl } from "./uploads";

export const parseId = (raw: string): number | null => {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
};

export const threadError = (error: string, status = 400) =>
  NextResponse.json({ success: false, error }, { status });

const AUTHOR = {
  select: { id: true, firstname: true, lastname: true, profilePic: true },
} satisfies Prisma.UserDefaultArgs;

const toAuthor = (u: Prisma.UserGetPayload<typeof AUTHOR>): ThreadAuthor => ({
  id: u.id,
  fullName: `${u.firstname} ${u.lastname}`.trim(),
  avatarUrl: resolveAvatarUrl(u.profilePic),
});

type VoteGroup = { value: number; _count: { _all: number } };

const toVoteCounts = (groups: VoteGroup[]): VoteCounts => ({
  up: groups.find((g) => g.value === 1)?._count._all ?? 0,
  down: groups.find((g) => g.value === -1)?._count._all ?? 0,
});

/** What a list needs. The viewer id picks out their own vote; 0 matches nobody. */
export const threadSummarySelect = (viewerId: number | null) =>
  ({
    id: true,
    title: true,
    topic: true,
    excerpt: true,
    thumbnail: true,
    score: true,
    createdAt: true,
    editedAt: true,
    user: AUTHOR,
    group: contentGroupSelect(viewerId),
    votes: { where: { userId: viewerId ?? 0 }, select: { value: true } },
    _count: { select: { comments: { where: { deleted: false } } } },
  }) satisfies Prisma.ThreadSelect;

type SummaryRow = Prisma.ThreadGetPayload<{ select: ReturnType<typeof threadSummarySelect> }>;

export async function toThreadSummaries(rows: SummaryRow[]): Promise<ThreadSummary[]> {
  const groups = await prisma.threadVote.groupBy({
    by: ["threadId", "value"],
    where: { threadId: { in: rows.map((r) => r.id) } },
    _count: { _all: true },
  });
  return rows.map((r) => toThreadSummary(r, toVoteCounts(groups.filter((g) => g.threadId === r.id))));
}

function toThreadSummary(row: SummaryRow, votes: VoteCounts): ThreadSummary {
  const group = toContentGroup(row.group);
  return {
    id: row.id,
    title: row.title,
    topic: row.topic,
    excerpt: row.excerpt,
    thumbnail: lockFiles(row.thumbnail, group),
    score: row.score,
    votes,
    myVote: (row.votes[0]?.value ?? 0) as VoteValue,
    commentsCount: row._count.comments,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    author: toAuthor(row.user),
    group,
  };
}

/** What the routes need to check who may do what. Null when the viewer may not see the thread. */
export async function threadForViewer(id: number | null, viewer: Viewer) {
  if (id === null) return null;
  const row = await prisma.thread.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      title: true,
      allowComments: true,
      content: true,
      coverImage: true,
      group: contentGroupSelect(viewer?.id ?? null),
    },
  });
  if (!row) return null;
  const group: ContentGroup | null = toContentGroup(row.group);
  return canReadGroup(group, viewer) ? { ...row, group } : null;
}

export async function getThread(id: number, viewer: Viewer): Promise<ThreadDetail | null> {
  const row = await prisma.thread.findUnique({
    where: { id },
    select: {
      ...threadSummarySelect(viewer?.id ?? null),
      content: true,
      coverImage: true,
      design: true,
      allowComments: true,
    },
  });
  if (!row) return null;
  const group = toContentGroup(row.group);
  if (!canReadGroup(group, viewer)) return null;
  const [summary] = await toThreadSummaries([row]);
  return {
    ...summary,
    content: lockFiles(sanitizeThreadDoc(row.content), group),
    coverImage: lockFiles(row.coverImage, group),
    design: sanitizeThreadDesign(row.design),
    allowComments: row.allowComments,
  };
}

export const threadCommentSelect = (viewerId: number | null) =>
  ({
    id: true,
    parentId: true,
    text: true,
    deleted: true,
    score: true,
    createdAt: true,
    user: AUTHOR,
    votes: { where: { userId: viewerId ?? 0 }, select: { value: true } },
  }) satisfies Prisma.ThreadCommentSelect;

type CommentRow = Prisma.ThreadCommentGetPayload<{ select: ReturnType<typeof threadCommentSelect> }>;

/** The rows must be comments of this thread. */
export async function toThreadComments(
  threadId: number,
  rows: CommentRow[]
): Promise<ThreadCommentItem[]> {
  const groups = await prisma.threadCommentVote.groupBy({
    by: ["commentId", "value"],
    where: { comment: { threadId } },
    _count: { _all: true },
  });
  const byComment = new Map<number, VoteGroup[]>();
  for (const g of groups) byComment.set(g.commentId, [...(byComment.get(g.commentId) ?? []), g]);
  return rows.map((r) => toThreadComment(r, toVoteCounts(byComment.get(r.id) ?? [])));
}

export function toThreadComment(
  row: CommentRow,
  votes: VoteCounts = { up: 0, down: 0 }
): ThreadCommentItem {
  return {
    id: row.id,
    parentId: row.parentId,
    author: row.deleted ? null : toAuthor(row.user),
    text: row.deleted ? "" : row.text,
    score: row.score,
    votes,
    myVote: (row.votes[0]?.value ?? 0) as VoteValue,
    createdAt: row.createdAt.toISOString(),
  };
}

const isThreadImage = (url: string) => isStoredUpload(url, "threads") || isExampleImage(url);

/** Reads and checks what the thread editor sends. Throws an Error with a message for the user. */
export async function readThreadInput(req: NextRequest, groupId: number | null) {
  const raw = unlockFiles(await req.text(), groupId);
  if (raw.length > THREAD_MAX_JSON) throw new Error("This thread is too long.");
  const body = JSON.parse(raw) ?? {};

  const title = typeof body.title === "string" ? body.title.replace(/\s+/g, " ").trim() : "";
  if (!title) throw new Error("Please add a title.");
  if (title.length > THREAD_TITLE_MAX) {
    throw new Error(`The title can have up to ${THREAD_TITLE_MAX} characters.`);
  }

  const content = sanitizeThreadDoc(body.content, isThreadImage);
  const text = threadDocText(content).trim();
  const images = threadDocImages(content);
  if (!text && images.length === 0) throw new Error("Please write something or add a picture.");
  if (text.length > THREAD_MAX_TEXT) throw new Error("This thread is too long.");

  const coverImage =
    isThreadImageUrl(body.coverImage) && isThreadImage(body.coverImage)
      ? body.coverImage
      : null;
  const design = sanitizeThreadDesign(body.design);
  if (design.cover === "photo" && !coverImage) design.cover = "none";
  const cover = design.cover === "photo" ? coverImage : null;

  return {
    title,
    topic: THREAD_TOPICS.find((t) => t === body.topic) ?? "General",
    content: content as unknown as Prisma.InputJsonObject,
    text,
    excerpt: text.replace(/\s+/g, " ").slice(0, 300),
    coverImage: cover,
    thumbnail: cover ?? images[0] ?? null,
    design: design as unknown as Prisma.InputJsonObject,
    allowComments: body.allowComments !== false,
  };
}

export const threadImages = (row: { content: unknown; coverImage: string | null }): string[] => [
  ...threadDocImages(sanitizeThreadDoc(row.content)),
  ...(row.coverImage ? [row.coverImage] : []),
];

/** Deletes pictures that none of the author's threads show any more. Call after saving. */
export async function deleteUnusedThreadImages(userId: number, urls: string[]): Promise<void> {
  const own = [...new Set(urls)].filter((url) => isOwnThreadImage(url, userId));
  if (own.length === 0) return;
  const rows = await prisma.thread.findMany({
    where: { userId },
    select: { content: true, coverImage: true },
  });
  const used = new Set(rows.flatMap(threadImages));
  await Promise.all(own.filter((url) => !used.has(url)).map(deleteUploadedFile));
}

export function parseVote(raw: unknown): VoteValue | null {
  return raw === 1 || raw === 0 || raw === -1 ? raw : null;
}

/** Sets a user's vote and returns the new counts, or null when the thread is gone. */
export async function voteOnThread(id: number, userId: number, value: VoteValue) {
  return prisma.$transaction(async (db) => {
    // One vote at a time per thread, so the score always matches the votes.
    await db.$queryRaw`SELECT id FROM threads WHERE id = ${id} FOR UPDATE`;
    const thread = await db.thread.findUnique({
      where: { id },
      select: { createdAt: true, userId: true, title: true },
    });
    if (!thread) return null;
    const key = { threadId_userId: { threadId: id, userId } };
    if (value === 0) await db.threadVote.deleteMany({ where: { threadId: id, userId } });
    else {
      await db.threadVote.upsert({
        where: key,
        create: { threadId: id, userId, value },
        update: { value },
      });
    }
    const groups = await db.threadVote.groupBy({
      by: ["value"],
      where: { threadId: id },
      _count: { _all: true },
    });
    const votes = toVoteCounts(groups);
    const score = votes.up - votes.down;
    await db.thread.update({
      where: { id },
      data: { score, hotRank: threadHotRank(score, thread.createdAt) },
    });
    return { votes, authorId: thread.userId, title: thread.title };
  });
}

export async function voteOnComment(id: number, userId: number, value: VoteValue) {
  return prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM thread_comments WHERE id = ${id} FOR UPDATE`;
    const comment = await db.threadComment.findUnique({ where: { id }, select: { deleted: true } });
    if (!comment || comment.deleted) return null;
    if (value === 0) await db.threadCommentVote.deleteMany({ where: { commentId: id, userId } });
    else {
      await db.threadCommentVote.upsert({
        where: { commentId_userId: { commentId: id, userId } },
        create: { commentId: id, userId, value },
        update: { value },
      });
    }
    const groups = await db.threadCommentVote.groupBy({
      by: ["value"],
      where: { commentId: id },
      _count: { _all: true },
    });
    const votes = toVoteCounts(groups);
    await db.threadComment.update({ where: { id }, data: { score: votes.up - votes.down } });
    return { votes };
  });
}
