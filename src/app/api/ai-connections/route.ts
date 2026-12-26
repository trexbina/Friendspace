import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  MAX_AI_CONNECTIONS,
  hashAiToken,
  liveConnection,
  newAiToken,
} from "@/lib/ai-connections";
import type { AiDraft, AiStatus } from "@/lib/ai-draft";

const fail = (error: string) => NextResponse.json({ success: false, error }, { status: 400 });

/** The user's AI connections and the newest draft waiting for them. */
async function loadStatus(userId: number): Promise<AiStatus> {
  const rows = await prisma.aiConnection.findMany({
    where: { userId, ...liveConnection() },
    orderBy: { id: "asc" },
  });
  const waiting = rows.filter((r) => r.draft && r.draftAt);
  const pageOf = (r: (typeof rows)[number]) => (r.draft as unknown as AiDraft).pageId ?? null;
  const pageIds = waiting.map(pageOf).filter((id) => id !== null);
  const pages =
    pageIds.length > 0
      ? await prisma.shareSpace.findMany({
          where: { id: { in: pageIds }, userId },
          select: { id: true },
        })
      : [];
  const newest = waiting
    // Changes to a page that was deleted since have nowhere to go.
    .filter((r) => pageOf(r) === null || pages.some((p) => p.id === pageOf(r)))
    .sort((a, b) => b.draftAt!.getTime() - a.draftAt!.getTime())[0];
  return {
    connections: rows.map((r) => ({
      id: r.id,
      name: r.clientName,
      lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
    })),
    draft: newest
      ? {
          connectionId: newest.id,
          at: newest.draftAt!.toISOString(),
          from: newest.clientName ?? "AI app",
          content: newest.draft as unknown as AiDraft,
        }
      : null,
  };
}

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  return NextResponse.json({ success: true, status: await loadStatus(auth.user.id) });
}

/** Makes a new private link. It is shown once, here. */
export async function POST() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const userId = auth.user.id;

  await prisma.aiConnection.deleteMany({ where: { userId, NOT: liveConnection() } });
  if ((await prisma.aiConnection.count({ where: { userId } })) >= MAX_AI_CONNECTIONS) {
    return fail(`You can have up to ${MAX_AI_CONNECTIONS} AI connections. Remove one first.`);
  }

  const token = newAiToken();
  const { id } = await prisma.aiConnection.create({
    data: { userId, tokenHash: hashAiToken(token) },
  });
  return NextResponse.json({
    success: true,
    id,
    path: `/api/mcp/${token}`,
    status: await loadStatus(userId),
  });
}

/** Turns off a connection, or with `draftAt` only clears that draft. */
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id)) return fail("Invalid connection.");

  const where = { id, userId: auth.user.id };
  const draftAt = req.nextUrl.searchParams.get("draftAt");
  if (draftAt) {
    const date = new Date(draftAt);
    if (Number.isNaN(date.getTime())) return fail("Invalid draft.");
    // Matching the time keeps a newer draft that arrived meanwhile.
    await prisma.aiConnection.updateMany({
      where: { ...where, draftAt: date },
      data: { draft: Prisma.DbNull, draftAt: null },
    });
  } else {
    await prisma.aiConnection.deleteMany({ where });
  }
  return NextResponse.json({ success: true, status: await loadStatus(auth.user.id) });
}
