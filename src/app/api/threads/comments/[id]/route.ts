import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { parseId, threadError, threadForViewer } from "@/lib/threads-server";

/** For the comment's author, the thread's author, and admins of the group or the site. */
export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = parseId((await context.params).id);
  if (id === null) return threadError("Comment not found.", 404);

  try {
    const comment = await prisma.threadComment.findUnique({
      where: { id },
      select: {
        userId: true,
        threadId: true,
        _count: { select: { replies: true } },
      },
    });
    const thread = comment && (await threadForViewer(comment.threadId, auth.user));
    if (!comment || !thread) return threadError("Comment not found.", 404);
    if (
      ![comment.userId, thread.userId].includes(auth.user.id) &&
      !thread.group?.can.includes("moderate") &&
      auth.user.role !== "admin"
    ) {
      return threadError("You cannot delete this comment.", 403);
    }
    // Replies stay readable under a "deleted" placeholder.
    const kept = comment._count.replies > 0;
    if (kept) await prisma.threadComment.update({ where: { id }, data: { deleted: true, text: "" } });
    else await prisma.threadComment.delete({ where: { id } });
    return NextResponse.json({ success: true, kept });
  } catch (err) {
    console.error("Thread comment delete error:", err);
    return threadError("Could not delete the comment.", 500);
  }
}
