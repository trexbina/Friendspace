import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import GroupForm from "@/components/GroupForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New group | Thinkspace" };

export default async function NewGroupPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  return (
    <AppShell role={user.role} viewUserId={user.id}>
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-8 pb-16">
        <Link
          href="/groups"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" /> All groups
        </Link>
        <h1 className="mt-4 mb-6 text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
          New group
        </h1>
        <GroupForm />
      </div>
    </AppShell>
  );
}
