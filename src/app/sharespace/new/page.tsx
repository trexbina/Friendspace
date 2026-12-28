import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getGroup } from "@/lib/groups-server";
import { DEFAULT_SHARE_DESIGN, EMPTY_INFOBOX } from "@/lib/sharespace";
import { isGroupManager } from "@/lib/groups";
import { SHARE_SPACE_TEMPLATES } from "@/lib/sharespace-templates";
import AppShell from "@/components/AppShell";
import ShareSpaceDetailClient from "@/components/ShareSpaceDetailClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New Share Space | Thinkspace" };

export default async function NewShareSpacePage({
  searchParams,
}: {
  searchParams: Promise<{ ai?: string; template?: string; group?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");
  const { ai, template: templateId, group: groupId } = await searchParams;
  const group = groupId === undefined ? null : await getGroup(Number(groupId) || 0, user);
  if (groupId !== undefined && (group?.my?.status !== "active" || !group.hasSpaces)) {
    redirect(group ? `/groups/${group.id}` : "/groups");
  }
  const template = SHARE_SPACE_TEMPLATES.find((t) => t.id === templateId);
  const now = new Date().toISOString();

  return (
    <AppShell role={user.role} viewUserId={user.id} canEditTheme={false}>
      <ShareSpaceDetailClient
        isNew
        initialPanel={ai ? "ai" : null}
        currentUserId={user.id}
        currentUserRole={user.role}
        initialItem={{
          id: 0,
          userId: user.id,
          title: template?.title ?? "",
          tagline: template?.tagline ?? "",
          category: template?.category ?? "Idea",
          description: template?.description ?? "",
          sections: (template?.sections ?? []).map((s, i) => ({
            id: `sec_${templateId}_${i}`,
            ...s,
          })),
          infobox: EMPTY_INFOBOX,
          emblemImage: null,
          bannerImage: null,
          design: { ...DEFAULT_SHARE_DESIGN, ...template?.design },
          visibility: group ? "group" : "public",
          allowComments: true,
          allowDownloads: true,
          showAuthor: true,
          totalBytes: 0,
          createdAt: now,
          updatedAt: now,
          upvotesCount: 0,
          commentsCount: 0,
          upvoted: false,
          author: { id: user.id, fullName: "", avatarUrl: "" },
          attachments: [],
          group: group && {
            id: group.id,
            name: group.name,
            isPrivate: group.isPrivate,
            canPost: true,
            canManage: isGroupManager(group.my),
          },
        }}
      />
    </AppShell>
  );
}
