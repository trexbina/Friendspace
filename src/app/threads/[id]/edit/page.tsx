import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getThread, parseId } from "@/lib/threads-server";
import AppShell from "@/components/AppShell";
import ThreadEditor from "@/components/ThreadEditor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit thread | Thinkspace" };

export default async function EditThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  const id = parseId((await params).id);
  const thread = id === null ? null : await getThread(id, user?.id ?? null);
  if (!thread) notFound();
  if (thread.author.id !== user?.id) redirect(`/threads/${thread.id}`);
  return (
    <AppShell role={user.role} viewUserId={user.id}>
      <ThreadEditor
        key={thread.id}
        thread={thread}
        userId={user.id}
        openAi={(await searchParams).ai === "1"}
      />
    </AppShell>
  );
}
