import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { resolveAvatarUrl } from "@/lib/uploads";
import AppShell from "@/components/AppShell";
import ProfileWall from "@/components/ProfileWall";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={true}>
      <Suspense fallback={<div className="p-16 text-center text-gray-500">Loading...</div>}>
        <ProfileWall
          currentUserId={user.id}
          currentUserName={user.fullName}
          currentUserAvatar={resolveAvatarUrl(user.profilePic)}
          currentUserRole={user.role}
          profileUserId={user.id}
        />
      </Suspense>
    </AppShell>
  );
}
