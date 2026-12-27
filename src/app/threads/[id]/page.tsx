import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getThread, parseId } from "@/lib/threads-server";
import AppShell from "@/components/AppShell";
import GuestShell from "@/components/GuestShell";
import ThreadView from "@/components/ThreadView";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** Cached, so the page title and the page share one read. */
const load = cache(async (raw: string) => {
  const user = await getSessionUser();
  const id = parseId(raw);
  return { user, thread: id === null ? null : await getThread(id, user?.id ?? null) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { thread } = await load((await params).id);
  if (!thread) return { title: "Thinkspace" };
  return { title: `${thread.title} | Thinkspace`, description: thread.excerpt || undefined };
}

export default async function ThreadPage({ params }: Props) {
  const { user, thread } = await load((await params).id);
  if (!thread) notFound();
  const viewer = user && { id: user.id, role: user.role };
  // The key gives fresh votes and comments after an edit or a switch of threads.
  const view = <ThreadView key={`${thread.id}:${thread.editedAt}`} thread={thread} viewer={viewer} />;
  return user ? (
    <AppShell role={user.role} viewUserId={user.id}>
      {view}
    </AppShell>
  ) : (
    <GuestShell>{view}</GuestShell>
  );
}
