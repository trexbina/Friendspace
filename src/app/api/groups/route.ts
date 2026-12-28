import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { groupError, listGroups, readGroupInput } from "@/lib/groups-server";

const MAX_OWNED = 30;

/** Private groups show up too, by name and description, so people can ask to join. */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const type = params.get("type");
  const filter = {
    onlyMine: params.get("mine") === "1",
    isPrivate: type === "private" ? true : type === "public" ? false : undefined,
  };
  const q = (params.get("q") ?? "").trim().slice(0, 200);
  try {
    const viewer = await getSessionUser();
    const words = q.split(/\s+/).filter(Boolean).slice(0, 6);
    return NextResponse.json({ success: true, groups: await listGroups(viewer, words, filter) });
  } catch (err) {
    console.error("Groups GET error:", err);
    return groupError("Could not load groups.", 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  let input;
  try {
    input = await readGroupInput(req);
  } catch (err) {
    return groupError((err as Error).message);
  }
  try {
    const owned = await prisma.groupMember.count({
      where: { userId: auth.user.id, role: "owner" },
    });
    if (owned >= MAX_OWNED) return groupError(`You can own up to ${MAX_OWNED} groups.`);
    const { id } = await prisma.group.create({
      data: {
        ...input,
        members: { create: { userId: auth.user.id, role: "owner", status: "active" } },
      },
      select: { id: true },
    });
    return NextResponse.json({ success: true, id });
  } catch (err) {
    console.error("Group create error:", err);
    return groupError("Could not create the group. Please try again.", 500);
  }
}
