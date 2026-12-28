import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isGroupManager } from "@/lib/groups";
import { getGroup, groupError } from "@/lib/groups-server";
import { parseId } from "@/lib/threads-server";
import {
  UPLOAD_RULES,
  deleteUploadedFile,
  isStoredUpload,
  readUpload,
  saveUploadedFile,
} from "@/lib/uploads";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

async function findManaged(context: Context) {
  const auth = await requireAuth();
  if (auth.error) return { error: auth.error };
  const id = parseId((await context.params).id);
  const group = id === null ? null : await getGroup(id, auth.user);
  if (!group) return { error: groupError("Group not found.", 404) };
  if (!isGroupManager(group.my)) {
    return { error: groupError("Only group admins can change the cover.", 403) };
  }
  const save = async (data: { coverImage?: string | null; coverPosition: number }) => {
    await prisma.group.update({ where: { id: group.id }, data });
    return NextResponse.json({ success: true, group: await getGroup(group.id, auth.user) });
  };
  return { user: auth.user, group, save };
}

/** Adds or replaces the cover picture. */
export async function POST(req: NextRequest, context: Context) {
  const found = await findManaged(context);
  if (found.error) return found.error;
  const { user, group, save } = found;
  let url: string;
  try {
    const file = await readUpload(await req.formData(), "image", user.id);
    if (!file) return groupError("Please choose a picture.");
    if (!(file instanceof File) && !isStoredUpload(file.blobUrl, "group-covers")) {
      return groupError("Invalid upload reference.");
    }
    const { mimes, maxBytes } = UPLOAD_RULES["group-covers"];
    ({ url } = await saveUploadedFile(file, `group-covers/${user.id}`, mimes, maxBytes, "cover"));
  } catch (err) {
    return groupError((err instanceof Error && err.message) || "Could not add the picture.");
  }
  try {
    const res = await save({ coverImage: url, coverPosition: 50 });
    if (group.coverImage !== url) await deleteUploadedFile(group.coverImage);
    return res;
  } catch (err) {
    console.error("Group cover error:", err);
    await deleteUploadedFile(url);
    return groupError("Could not save the picture. Please try again.", 500);
  }
}

/** Moves the cover picture up or down. */
export async function PATCH(req: NextRequest, context: Context) {
  const found = await findManaged(context);
  if (found.error) return found.error;
  const position = Number((await req.json().catch(() => null))?.position);
  if (!Number.isFinite(position)) return groupError("Invalid request.");
  return found.save({ coverPosition: Math.round(Math.min(100, Math.max(0, position))) });
}

export async function DELETE(_req: NextRequest, context: Context) {
  const found = await findManaged(context);
  if (found.error) return found.error;
  const res = await found.save({ coverImage: null, coverPosition: 50 });
  await deleteUploadedFile(found.group.coverImage);
  return res;
}
