import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import PhotosClient from "@/components/PhotosClient";

export const dynamic = "force-dynamic";

export default async function PhotosPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const sp = await searchParams;
  const viewUserId = sp.userId && Number(sp.userId) > 0 ? Number(sp.userId) : user.id;

  return (
    <AppShell role={user.role} viewUserId={viewUserId} canEditTheme={false}>
      <Suspense fallback={<div className="p-16 text-center text-gray-500">Loading photos...</div>}>
        <PhotosClient currentUserId={user.id} />
      </Suspense>
    </AppShell>
  );
}
