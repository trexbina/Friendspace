import type { GroupDetail } from "./groups";
import { sendForm } from "./upload-client";

async function readGroup(res: Response): Promise<GroupDetail> {
  const data = await res.json();
  if (!data.success) throw new Error(data.error);
  return data.group;
}

/** Join, ask to join or accept an invite; or leave, take back a request or decline. */
export const changeMembership = async (groupId: number, action: "join" | "leave") =>
  readGroup(
    await fetch(`/api/groups/${groupId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    })
  );

export async function uploadGroupCover(groupId: number, file: File): Promise<GroupDetail> {
  if (file.size > 15 * 1024 * 1024) throw new Error("Pictures can be up to 15 MB.");
  const form = new FormData();
  form.append("image", file);
  return readGroup(await sendForm(`/api/groups/${groupId}/cover`, form, { image: "group-covers" }));
}

export const removeGroupCover = async (groupId: number) =>
  readGroup(await fetch(`/api/groups/${groupId}/cover`, { method: "DELETE" }));

export const moveGroupCover = async (groupId: number, position: number) =>
  readGroup(
    await fetch(`/api/groups/${groupId}/cover`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ position }),
    })
  );
