import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { talkBlock } from "@/lib/groups";
import { prisma } from "@/lib/prisma";
import { parseId, parseVote, threadError, threadForViewer, voteOnComment } from "@/lib/threads-server";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = parseId((await context.params).id);
  const value = parseVote((await req.json().catch(() => null))?.value);
  if (id === null || value === null) return threadError("Invalid request.");
  try {
    const comment = await prisma.threadComment.findUnique({
      where: { id },
      select: { threadId: true },
    });
    const thread = comment && (await threadForViewer(comment.threadId, auth.user));
    if (!thread) return threadError("Comment not found.", 404);
    const blocked = talkBlock(thread.group);
    if (blocked) return threadError(blocked, 403);
    const result = await voteOnComment(id, auth.user.id, value);
    if (!result) return threadError("Comment not found.", 404);
    return NextResponse.json({ success: true, votes: result.votes, myVote: value });
  } catch (err) {
    console.error("Thread comment vote error:", err);
    return threadError("Could not save your vote.", 500);
  }
}
