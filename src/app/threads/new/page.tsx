import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import ThreadEditor from "@/components/ThreadEditor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New thread | Thinkspace" };

export default async function NewThreadPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  return (
    <AppShell role={user.role} viewUserId={user.id}>
      <ThreadEditor userId={user.id} />
    </AppShell>
  );
}
