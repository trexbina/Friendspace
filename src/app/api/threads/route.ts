import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { parseThreadSort, threadHotRank } from "@/lib/threads";
import {
  readThreadInput,
  threadError,
  threadSummarySelect,
  toThreadSummaries,
} from "@/lib/threads-server";

export const runtime = "nodejs";

const PAGE_SIZE = 20;

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const sort = parseThreadSort(params.get("sort"));
  const topic = params.get("topic");
  const mine = params.get("mine") === "1";
  const page = Math.min(500, Math.max(0, Math.floor(Number(params.get("page"))) || 0));
  const words = (params.get("q") ?? "").trim().slice(0, 200).split(/\s+/).filter(Boolean).slice(0, 6);

  try {
    const viewer = await getSessionUser();
    if (mine && !viewer) return NextResponse.json({ success: true, items: [], more: false });

    const orderBy: Prisma.ThreadOrderByWithRelationInput[] =
      sort === "new"
        ? [{ createdAt: "desc" }]
        : sort === "top"
        ? [{ score: "desc" }, { createdAt: "desc" }]
        : [{ hotRank: "desc" }];

    const rows = await prisma.thread.findMany({
      where: {
        ...(topic && { topic }),
        ...(mine && viewer && { userId: viewer.id }),
        // Every word must be somewhere in the title, the text or the author's name.
        AND: words.map((word) => {
          const has = { contains: word, mode: "insensitive" as const };
          return {
            OR: [
              { title: has },
              { text: has },
              { user: { firstname: has } },
              { user: { lastname: has } },
            ],
          };
        }),
      },
      orderBy: [...orderBy, { id: "desc" }],
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE + 1,
      select: threadSummarySelect(viewer?.id ?? null),
    });
    return NextResponse.json({
      success: true,
      items: await toThreadSummaries(rows.slice(0, PAGE_SIZE)),
      more: rows.length > PAGE_SIZE,
    });
  } catch (err) {
    console.error("Threads GET error:", err);
    return threadError("Could not load threads.", 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  let input;
  try {
    input = await readThreadInput(req);
  } catch (err) {
    return threadError(err instanceof SyntaxError ? "Invalid request." : (err as Error).message);
  }
  try {
    const createdAt = new Date();
    const created = await prisma.thread.create({
      data: { ...input, userId: auth.user.id, createdAt, hotRank: threadHotRank(0, createdAt) },
      select: { id: true },
    });
    return NextResponse.json({ success: true, id: created.id });
  } catch (err) {
    console.error("Thread create error:", err);
    return threadError("Could not publish the thread. Please try again.", 500);
  }
}
