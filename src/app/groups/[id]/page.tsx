import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getGroup } from "@/lib/groups-server";
import { parseId } from "@/lib/threads-server";
import { resolveAvatarUrl } from "@/lib/uploads";
import AppShell from "@/components/AppShell";
import GroupView from "@/components/GroupView";
import GuestShell from "@/components/GuestShell";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Cached, so the page title and the page share one read. */
const load = cache(async (raw: string) => {
  const user = await getSessionUser();
  const id = parseId(raw);
  return { user, group: id === null ? null : await getGroup(id, user) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { group } = await load((await params).id);
  return { title: group ? `${group.name} | Thinkspace` : "Thinkspace" };
}

export default async function GroupPage({ params, searchParams }: Props) {
  const { user, group } = await load((await params).id);
  if (!group) notFound();
  const { tab } = await searchParams;
  const view = (
    <GroupView
      key={group.id}
      initial={group}
      initialTab={typeof tab === "string" ? tab : null}
      viewer={
        user && {
          id: user.id,
          role: user.role,
          fullName: user.fullName,
          avatarUrl: resolveAvatarUrl(user.profilePic),
        }
      }
    />
  );
  return user ? (
    <AppShell role={user.role} viewUserId={user.id}>
      {view}
    </AppShell>
  ) : (
    <GuestShell>{view}</GuestShell>
  );
}
