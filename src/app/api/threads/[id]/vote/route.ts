import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { talkBlock } from "@/lib/groups";
import { stillReads } from "@/lib/groups-server";
import { parseId, parseVote, threadError, threadForViewer, voteOnThread } from "@/lib/threads-server";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = parseId((await context.params).id);
  const value = parseVote((await req.json().catch(() => null))?.value);
  if (id === null || value === null) return threadError("Invalid request.");

  try {
    const thread = await threadForViewer(id, auth.user);
    if (!thread) return threadError("Thread not found.", 404);
    const blocked = talkBlock(thread.group);
    if (blocked) return threadError(blocked, 403);
    const result = await voteOnThread(id, auth.user.id, value);
    if (!result) return threadError("Thread not found.", 404);

    if (value === 1 && (await stillReads(thread.group, result.authorId))) {
      const notice = {
        userId: result.authorId,
        actorId: auth.user.id,
        type: "thread_upvote" as const,
        referenceId: id,
      };
      // Voting on and off should not notify the author again and again.
      const before = await prisma.notification.findFirst({ where: notice, select: { id: true } });
      if (!before) {
        await createNotification({
          ...notice,
          message: `${auth.user.fullName} upvoted your thread: "${result.title.slice(0, 45)}"`,
        });
      }
    }
    return NextResponse.json({ success: true, votes: result.votes, myVote: value });
  } catch (err) {
    console.error("Thread vote error:", err);
    return threadError("Could not save your vote.", 500);
  }
}
