import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import GroupsList from "@/components/GroupsList";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Groups | Thinkspace" };

export default async function GroupsPage() {
  const user = await getSessionUser();
  // Guests have no groups of their own.
  if (!user) redirect("/groups/find");
  return (
    <AppShell role={user.role} viewUserId={user.id}>
      <GroupsList signedIn find={false} />
    </AppShell>
  );
}
