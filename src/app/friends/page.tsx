import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import FriendsClient from "@/components/FriendsClient";

export const dynamic = "force-dynamic";

export default async function FriendsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={false}>
      <FriendsClient />
    </AppShell>
  );
}
