import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { talkBlock } from "@/lib/groups";
import { stillReads } from "@/lib/groups-server";
import { THREAD_COMMENT_MAX } from "@/lib/threads";
import {
  parseId,
  threadCommentSelect,
  threadError,
  threadForViewer,
  toThreadComment,
  toThreadComments,
} from "@/lib/threads-server";

type Context = { params: Promise<{ id: string }> };

/** All comments, oldest first, so a parent always comes before its replies. */
export async function GET(_req: NextRequest, context: Context) {
  const id = parseId((await context.params).id);
  if (id === null) return threadError("Thread not found.", 404);
  try {
    const viewer = await getSessionUser();
    if (!(await threadForViewer(id, viewer))) return threadError("Thread not found.", 404);
    const rows = await prisma.threadComment.findMany({
      where: { threadId: id },
      orderBy: { id: "asc" },
      take: 1000,
      select: threadCommentSelect(viewer?.id ?? null),
    });
    return NextResponse.json({ success: true, comments: await toThreadComments(id, rows) });
  } catch (err) {
    console.error("Thread comments GET error:", err);
    return threadError("Could not load comments.", 500);
  }
}

export async function POST(req: NextRequest, context: Context) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = parseId((await context.params).id);
  if (id === null) return threadError("Thread not found.", 404);

  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return threadError("Please write a comment.");
  if (text.length > THREAD_COMMENT_MAX) {
    return threadError(`Comments can have up to ${THREAD_COMMENT_MAX} characters.`);
  }

  try {
    const thread = await threadForViewer(id, auth.user);
    if (!thread) return threadError("Thread not found.", 404);
    const blocked = talkBlock(thread.group);
    if (blocked) return threadError(blocked, 403);
    if (!thread.allowComments) return threadError("Comments are turned off.", 403);

    const parentId = body.parentId == null ? null : parseId(String(body.parentId));
    const parent =
      parentId === null
        ? null
        : await prisma.threadComment.findFirst({
            where: { id: parentId, threadId: id, deleted: false },
            select: { id: true, userId: true },
          });
    if (body.parentId != null && !parent) return threadError("That comment was deleted.", 404);

    const created = await prisma.threadComment.create({
      data: { threadId: id, userId: auth.user.id, parentId: parent?.id, text },
      select: threadCommentSelect(auth.user.id),
    });

    const title = `"${thread.title.slice(0, 45)}"`;
    if (parent && (await stillReads(thread.group, parent.userId))) {
      await createNotification({
        userId: parent.userId,
        actorId: auth.user.id,
        type: "thread_reply",
        referenceId: id,
        message: `${auth.user.fullName} replied to your comment in ${title}`,
      });
    }
    if (parent?.userId !== thread.userId && (await stillReads(thread.group, thread.userId))) {
      await createNotification({
        userId: thread.userId,
        actorId: auth.user.id,
        type: "thread_comment",
        referenceId: id,
        message: `${auth.user.fullName} commented on your thread: ${title}`,
      });
    }
    return NextResponse.json({ success: true, comment: toThreadComment(created) });
  } catch (err) {
    console.error("Thread comment error:", err);
    return threadError("Could not post the comment.", 500);
  }
}
