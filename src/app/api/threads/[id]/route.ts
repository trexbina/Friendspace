import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  deleteUnusedThreadImages,
  parseId,
  readThreadInput,
  threadError,
  threadImages,
} from "@/lib/threads-server";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const findThread = async (context: Context) => {
  const id = parseId((await context.params).id);
  return id === null
    ? null
    : prisma.thread.findUnique({
        where: { id },
        select: { id: true, userId: true, content: true, coverImage: true },
      });
};

export async function PATCH(req: NextRequest, context: Context) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const thread = await findThread(context);
  if (!thread) return threadError("Thread not found.", 404);
  if (thread.userId !== auth.user.id) return threadError("Only the author can edit this.", 403);

  let input;
  try {
    input = await readThreadInput(req);
  } catch (err) {
    return threadError(err instanceof SyntaxError ? "Invalid request." : (err as Error).message);
  }
  try {
    await prisma.thread.update({
      where: { id: thread.id },
      data: { ...input, editedAt: new Date() },
    });
    await deleteUnusedThreadImages(thread.userId, threadImages(thread));
    return NextResponse.json({ success: true, id: thread.id });
  } catch (err) {
    console.error("Thread update error:", err);
    return threadError("Could not save the thread. Please try again.", 500);
  }
}

export async function DELETE(_req: NextRequest, context: Context) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const thread = await findThread(context);
  if (!thread) return threadError("Thread not found.", 404);
  if (thread.userId !== auth.user.id && auth.user.role !== "admin") {
    return threadError("Only the author can delete this.", 403);
  }
  try {
    await prisma.$transaction([
      prisma.thread.delete({ where: { id: thread.id } }),
      prisma.notification.deleteMany({
        where: {
          referenceId: thread.id,
          type: { in: ["thread_upvote", "thread_comment", "thread_reply"] },
        },
      }),
    ]);
    await deleteUnusedThreadImages(thread.userId, threadImages(thread));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Thread delete error:", err);
    return threadError("Could not delete the thread. Please try again.", 500);
  }
}
