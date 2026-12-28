import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getGroup } from "@/lib/groups-server";
import AppShell from "@/components/AppShell";
import ThreadEditor from "@/components/ThreadEditor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New thread | Thinkspace" };

export default async function NewThreadPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");
  const { ai, group: groupId } = await searchParams;
  const group = groupId === undefined ? null : await getGroup(Number(groupId) || 0, user);
  if (groupId !== undefined && (!group?.hasThreads || !group.my?.can.includes("threads"))) {
    redirect(group ? `/groups/${group.id}` : "/groups");
  }
  return (
    <AppShell role={user.role} viewUserId={user.id}>
      <ThreadEditor userId={user.id} group={group} openAi={ai === "1"} />
    </AppShell>
  );
}
