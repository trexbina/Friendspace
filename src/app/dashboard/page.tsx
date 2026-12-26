import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveAvatarUrl } from "@/lib/uploads";
import AppShell from "@/components/AppShell";
import ProfileWall from "@/components/ProfileWall";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");

  // The "from" check keeps the video closed even if saving "tutorial done" failed.
  let welcome = false;
  if ((await searchParams).from !== "tutorial") {
    const row = await prisma.user.findUnique({
      where: { id: user.id },
      select: { tutorialDone: true },
    });
    welcome = row ? !row.tutorialDone : false;
  }

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={true} welcome={welcome}>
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
