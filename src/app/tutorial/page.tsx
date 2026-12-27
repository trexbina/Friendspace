import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { musicForViewer } from "@/lib/music-server";
import { resolveAvatarUrl, resolveCoverUrl } from "@/lib/uploads";
import { sanitizeInfobox, sanitizeShareDesign, sanitizeShareSections } from "@/lib/sharespace";
import { plainShareText } from "@/lib/share-text";
import { SHARE_SPACE_TEMPLATES } from "@/lib/sharespace-templates";
import Tutorial, { TutorialExample } from "@/components/Tutorial";

export const dynamic = "force-dynamic";

/** The admin's public profile, first public song and top Share Space are the example. */
async function loadExample(): Promise<TutorialExample> {
  const admin = await prisma.user.findFirst({
    where: { role: "admin", status: "active" },
    orderBy: { id: "asc" },
    select: {
      id: true,
      uiSettings: { select: { profileMusic: true, musicTracks: true, musicPublic: true } },
      firstname: true,
      lastname: true,
      country: true,
      profilePic: true,
      coverPhoto: true,
      coverX: true,
      coverY: true,
      shareSpaces: {
        where: { visibility: "public" },
        orderBy: [{ upvotes: { _count: "desc" } }, { id: "desc" }],
        take: 1,
      },
    },
  });

  const song = admin ? musicForViewer(admin.uiSettings, admin.id, null).tracks[0] : undefined;
  const space = admin?.shareSpaces[0];
  const template = SHARE_SPACE_TEMPLATES[0];
  return {
    name: admin ? `${admin.firstname} ${admin.lastname}`.trim() : "Alex Rivera",
    country: admin?.country ?? "Philippines",
    avatarUrl: resolveAvatarUrl(admin?.profilePic),
    coverUrl: resolveCoverUrl(admin?.coverPhoto),
    coverPosition: `${admin?.coverX ?? 50}% ${admin?.coverY ?? 50}%`,
    song: song ? { url: song.url, title: song.title } : null,
    space: {
      title: space?.title ?? template.title,
      tagline: space?.tagline ?? template.tagline,
      description: space ? plainShareText(space.description) : template.description,
      category: space?.category ?? template.category,
      sections: space
        ? sanitizeShareSections(space.sections).map(({ id, title, parentId }) => ({ id, title, parentId }))
        : template.sections.map(({ title }) => ({ id: title, title })),
      infobox: sanitizeInfobox(space?.infobox),
      design: sanitizeShareDesign(space ? space.design : template.design),
      emblemImage: space?.emblemImage ?? null,
      bannerImage: space?.bannerImage ?? null,
    },
  };
}

export default async function TutorialPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/");
  // Seconds of the video they already saw in the dialog.
  const seen = Number((await searchParams).t);
  return (
    <Tutorial
      firstname={user.firstname}
      example={await loadExample()}
      videoFrom={Number.isFinite(seen) ? Math.max(0, seen) : 0}
    />
  );
}
