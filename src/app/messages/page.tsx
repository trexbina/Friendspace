import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import MessagesClient from "@/components/MessagesClient";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={false}>
      <Suspense fallback={<div className="p-16 text-center text-gray-500">Loading messages...</div>}>
        <MessagesClient currentUserId={user.id} />
      </Suspense>
    </AppShell>
  );
}
