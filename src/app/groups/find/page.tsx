import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import GroupsList from "@/components/GroupsList";
import GuestShell from "@/components/GuestShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Find groups | Thinkspace" };

export default async function FindGroupsPage() {
  const user = await getSessionUser();
  const list = <GroupsList signedIn={user !== null} find />;
  return user ? (
    <AppShell role={user.role} viewUserId={user.id}>
      {list}
    </AppShell>
  ) : (
    <GuestShell>{list}</GuestShell>
  );
}
