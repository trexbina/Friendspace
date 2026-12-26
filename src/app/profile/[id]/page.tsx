import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { resolveAvatarUrl } from "@/lib/uploads";
import AppShell from "@/components/AppShell";
import ProfileWall from "@/components/ProfileWall";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const { id } = await params;
  const profileUserId = Number(id);
  if (!Number.isInteger(profileUserId) || profileUserId <= 0) {
    redirect("/dashboard");
  }

  const isSelf = profileUserId === user.id;

  return (
    <AppShell role={user.role} viewUserId={profileUserId} canEditTheme={isSelf}>
      <Suspense fallback={<div className="p-16 text-center text-gray-500">Loading...</div>}>
        <ProfileWall
          currentUserId={user.id}
          currentUserName={user.fullName}
          currentUserAvatar={resolveAvatarUrl(user.profilePic)}
          currentUserRole={user.role}
          profileUserId={profileUserId}
        />
      </Suspense>
    </AppShell>
  );
}
