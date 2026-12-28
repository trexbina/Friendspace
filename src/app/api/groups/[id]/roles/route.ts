import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { sanitizeRoles } from "@/lib/groups";
import { getGroup, groupError } from "@/lib/groups-server";
import { parseId } from "@/lib/threads-server";

/** Saves all roles at once. Only for the owner, so nobody can give themselves more rights. */
export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const id = parseId((await context.params).id);
  const group = id === null ? null : await getGroup(id, auth.user);
  if (!group) return groupError("Group not found.", 404);
  if (group.my?.role !== "owner") return groupError("Only the owner can change roles.", 403);

  const sent = (await req.json().catch(() => null))?.roles;
  if (!Array.isArray(sent)) return groupError("Invalid request.");
  const roles = sanitizeRoles(sent);
  const names = roles.map((r) => r.name.toLowerCase());
  if (roles.length !== sent.length) return groupError("Give every role a name.");
  if (new Set(names).size !== names.length || names.includes("owner")) {
    return groupError("Every role needs a different name.");
  }
  await prisma.$transaction([
    prisma.group.update({
      where: { id: group.id },
      data: { roles: roles as unknown as Prisma.InputJsonArray },
    }),
    // Members of a deleted role become normal members.
    prisma.groupMember.updateMany({
      where: { groupId: group.id, role: { notIn: ["owner", ...roles.map((r) => r.id)] } },
      data: { role: "member" },
    }),
  ]);
  return NextResponse.json({ success: true, group: await getGroup(group.id, auth.user) });
}
