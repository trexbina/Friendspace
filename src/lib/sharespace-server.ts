import { lockFiles } from "./group-files";
import type { ContentGroup } from "./groups";
import {
  type ContentGroupRow,
  type Viewer,
  canReadGroup,
  contentGroupSelect,
  toContentGroup,
} from "./groups-server";
import { prisma } from "./prisma";
import { areFriends } from "./notifications";
import {
  ShareInfobox,
  ShareSpaceDesign,
  ShareSpaceSection,
  sanitizeInfobox,
  sanitizeShareDesign,
  sanitizeShareSections,
} from "./sharespace";
import { shareTextImages } from "./share-text";
import { isOwnShareImage, resolveAvatarUrl } from "./uploads";

export interface SerializedAttachment {
  id: number;
  kind: string;
  filePath: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export interface SerializedShareSpace {
  id: number;
  userId: number;
  title: string;
  tagline: string;
  category: string;
  description: string;
  sections: ShareSpaceSection[];
  infobox: ShareInfobox;
  emblemImage: string | null;
  bannerImage: string | null;
  design: ShareSpaceDesign;
  visibility: string;
  allowComments: boolean;
  allowDownloads: boolean;
  showAuthor: boolean;
  totalBytes: number;
  createdAt: string;
  updatedAt: string;
  upvotesCount: number;
  commentsCount: number;
  upvoted: boolean;
  author: {
    id: number;
    fullName: string;
    avatarUrl: string;
  };
  attachments: SerializedAttachment[];
  /** Null for a page outside groups. */
  group: ContentGroup | null;
}

/** The owner's own pictures in the overview, all tabs and the info box. */
export function shareSpaceTextImages(
  share: { userId: number; description: string; sections: unknown; infobox: unknown; emblemImage: string | null; bannerImage: string | null }
): string[] {
  const text = [share.description, ...sanitizeShareSections(share.sections).map((s) => s.content)];
  const infoboxImage = sanitizeInfobox(share.infobox).image;
  return [...text.flatMap(shareTextImages), ...(infoboxImage ? [infoboxImage] : [])]
    .filter(
      (url) =>
        isOwnShareImage(url, share.userId) && url !== share.emblemImage && url !== share.bannerImage
    );
}

/** Every stored file of a page. */
export const shareSpaceFiles = (
  share: Parameters<typeof shareSpaceTextImages>[0] & { attachments: Array<{ filePath: string }> }
): Array<string | null> => [
  share.emblemImage,
  share.bannerImage,
  ...share.attachments.map((a) => a.filePath),
  ...shareSpaceTextImages(share),
];

export async function canViewShareSpace(
  // Every caller has to load the group, so none can forget it.
  share: { userId: number; visibility: string; group: ContentGroupRow },
  viewer: Viewer
): Promise<boolean> {
  if (share.group) return canReadGroup(toContentGroup(share.group), viewer);
  if (share.visibility === "public") return true;
  if (!viewer) return false;
  if (viewer.id === share.userId || viewer.role === "admin") return true;
  if (share.visibility === "friends") {
    return areFriends(viewer.id, share.userId);
  }
  return false;
}

export function serializeShareSpace(
  row: {
    id: number;
    userId: number;
    title: string;
    tagline: string | null;
    category: string;
    description: string;
    sections: unknown;
    infobox: unknown;
    emblemImage: string | null;
    bannerImage: string | null;
    design: unknown;
    visibility: string;
    allowComments: boolean;
    allowDownloads: boolean;
    showAuthor: boolean;
    totalBytes: number;
    createdAt: Date;
    updatedAt: Date;
    user: {
      id: number;
      firstname: string;
      lastname: string;
      profilePic: string | null;
    };
    attachments: Array<{
      id: number;
      kind: string;
      filePath: string;
      originalName: string;
      mimeType: string;
      fileSize: number;
      createdAt: Date;
    }>;
    upvotes?: Array<{ id: number }>;
    group: ContentGroupRow;
    _count: {
      upvotes: number;
      comments: number;
    };
  },
  viewerId: number | null
): SerializedShareSpace {
  const isOwner = viewerId === row.userId;
  const group = toContentGroup(row.group);
  const lock = <T,>(value: T) => lockFiles(value, group);
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    tagline: row.tagline || "",
    category: row.category,
    description: lock(row.description),
    sections: lock(sanitizeShareSections(row.sections)),
    infobox: lock(sanitizeInfobox(row.infobox)),
    emblemImage: lock(row.emblemImage),
    bannerImage: lock(row.bannerImage),
    design: sanitizeShareDesign(row.design),
    visibility: row.visibility,
    allowComments: row.allowComments,
    allowDownloads: row.allowDownloads,
    showAuthor: row.showAuthor,
    totalBytes: row.totalBytes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    upvotesCount: row._count.upvotes,
    commentsCount: row._count.comments,
    upvoted: Boolean(row.upvotes && row.upvotes.length > 0),
    author:
      row.showAuthor || isOwner
        ? {
            id: row.user.id,
            fullName: `${row.user.firstname} ${row.user.lastname}`.trim(),
            avatarUrl: resolveAvatarUrl(row.user.profilePic),
          }
        : {
            id: 0,
            fullName: "Anonymous Creator",
            avatarUrl: "/images/default-avatar.svg",
          },
    attachments: row.attachments.map((a) => ({
      id: a.id,
      kind: a.kind,
      filePath: lock(a.filePath),
      originalName: a.originalName,
      mimeType: a.mimeType,
      fileSize: a.fileSize,
      createdAt: a.createdAt.toISOString(),
    })),
    group,
  };
}

export async function getShareSpaceByIdForViewer(
  id: number,
  viewer: { id: number; role: string } | null
): Promise<SerializedShareSpace | null> {
  const row = await prisma.shareSpace.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          firstname: true,
          lastname: true,
          profilePic: true,
        },
      },
      attachments: {
        orderBy: { id: "asc" },
      },
      upvotes: viewer
        ? {
            where: { userId: viewer.id },
            select: { id: true },
          }
        : false,
      group: contentGroupSelect(viewer?.id ?? null),
      _count: {
        select: {
          upvotes: true,
          comments: true,
        },
      },
    },
  });

  if (!row) return null;
  const allowed = await canViewShareSpace(row, viewer);
  if (!allowed) return null;

  return serializeShareSpace(
    {
      ...row,
      upvotes: Array.isArray(row.upvotes) ? row.upvotes : [],
    },
    viewer?.id ?? null
  );
}
