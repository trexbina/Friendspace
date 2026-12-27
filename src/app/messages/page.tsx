import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import MessagesClient from "@/components/MessagesClient";

export const dynamic = "force-dynamic";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={false}>
      <MessagesClient
        currentUserId={user.id}
        initialWith={Number((await searchParams).with) || null}
      />
    </AppShell>
  );
}
