import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { THREAD_TOPICS, parseThreadSort } from "@/lib/threads";
import AppShell from "@/components/AppShell";
import GuestShell from "@/components/GuestShell";
import ThreadsFeed from "@/components/ThreadsFeed";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Threads | Thinkspace" };

export default async function ThreadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, params] = await Promise.all([getSessionUser(), searchParams]);
  const feed = (
    <ThreadsFeed
      signedIn={user !== null}
      initial={{
        q: typeof params.q === "string" ? params.q.slice(0, 200) : "",
        sort: parseThreadSort(params.sort),
        topic: THREAD_TOPICS.find((t) => t === params.topic) ?? "",
        mine: user !== null && params.mine === "1",
      }}
    />
  );
  return user ? (
    <AppShell role={user.role} viewUserId={user.id}>
      {feed}
    </AppShell>
  ) : (
    <GuestShell>{feed}</GuestShell>
  );
}
