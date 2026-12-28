import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isGroupManager } from "@/lib/groups";
import { deleteGroup, getGroup, groupError, readGroupInput } from "@/lib/groups-server";
import { parseId } from "@/lib/threads-server";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: Context) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = parseId((await context.params).id);
  const group = id === null ? null : await getGroup(id, auth.user);
  if (!group) return groupError("Group not found.", 404);
  if (!isGroupManager(group.my)) return groupError("Only group admins can change this.", 403);

  let input;
  try {
    input = await readGroupInput(req);
  } catch (err) {
    return groupError((err as Error).message);
  }
  // Members wrote inside knowing that only members read it.
  if (group.isPrivate && !input.isPrivate) {
    return groupError("A private group can't become public, to protect what members wrote.");
  }
  try {
    await prisma.group.update({ where: { id: group.id }, data: input });
    return NextResponse.json({ success: true, id: group.id });
  } catch (err) {
    console.error("Group update error:", err);
    return groupError("Could not save the group. Please try again.", 500);
  }
}

export async function DELETE(_req: NextRequest, context: Context) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = parseId((await context.params).id);
  const group = id === null ? null : await getGroup(id, auth.user);
  if (!group) return groupError("Group not found.", 404);
  if (group.my?.role !== "owner" && auth.user.role !== "admin") {
    return groupError("Only the owner can delete the group.", 403);
  }
  try {
    await deleteGroup(group.id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Group delete error:", err);
    return groupError("Could not delete the group. Please try again.", 500);
  }
}
