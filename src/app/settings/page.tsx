import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import AccountSettings from "@/components/AccountSettings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={false}>
      <AccountSettings user={user} />
    </AppShell>
  );
}
