import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { lockedGroupId } from "@/lib/groups-server";
import { getShareSpaceByIdForViewer } from "@/lib/sharespace-server";
import AppShell from "@/components/AppShell";
import ShareSpaceDetailClient from "@/components/ShareSpaceDetailClient";

export const dynamic = "force-dynamic";

export default async function ShareSpaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const shareId = Number(id);
  if (!Number.isInteger(shareId) || shareId <= 0) {
    notFound();
  }

  const user = await getSessionUser();
  const item = await getShareSpaceByIdForViewer(
    shareId,
    user ? { id: user.id, role: user.role } : null
  );

  if (!item) {
    // A link into a private group leads to the place to ask to join.
    const groupId = await lockedGroupId("page", shareId);
    if (groupId !== null) redirect(`/groups/${groupId}`);
    notFound();
  }

  if (user) {
    return (
      <AppShell role={user.role} viewUserId={user.id} canEditTheme={false}>
        <ShareSpaceDetailClient
          initialItem={item}
          currentUserId={user.id}
          currentUserRole={user.role}
        />
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb]">
      <header className="w-full bg-white/90 backdrop-blur border-b border-gray-200/70">
        <div className="max-w-[1320px] mx-auto px-5 h-[56px] flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg text-[#2b7ddb]">
            <img
              src="/images/smiley-blue.png"
              alt="Thinkspace"
              className="w-7 h-7 object-contain"
            />
            Thinkspace
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/sharespace"
              className="px-4 py-1.5 rounded-full text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              Share Space
            </Link>
            <Link
              href="/"
              className="px-4 py-1.5 rounded-full text-sm font-semibold bg-[#2b7ddb] text-white hover:opacity-90"
            >
              Login
            </Link>
          </div>
        </div>
      </header>
      <ShareSpaceDetailClient
        initialItem={item}
        currentUserId={null}
        currentUserRole={null}
      />
    </div>
  );
}
