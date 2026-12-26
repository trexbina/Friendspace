import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import ActivityClient from "@/components/ActivityClient";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={false}>
      <ActivityClient />
    </AppShell>
  );
}
