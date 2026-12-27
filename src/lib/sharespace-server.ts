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
import { resolveAvatarUrl } from "./uploads";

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
}

export async function canViewShareSpace(
  share: { userId: number; visibility: string },
  viewer: { id: number; role: string } | null
): Promise<boolean> {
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
    _count: {
      upvotes: number;
      comments: number;
    };
  },
  viewerId: number | null
): SerializedShareSpace {
  const isOwner = viewerId === row.userId;
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    tagline: row.tagline || "",
    category: row.category,
    description: row.description,
    sections: sanitizeShareSections(row.sections),
    infobox: sanitizeInfobox(row.infobox),
    emblemImage: row.emblemImage,
    bannerImage: row.bannerImage,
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
      filePath: a.filePath,
      originalName: a.originalName,
      mimeType: a.mimeType,
      fileSize: a.fileSize,
      createdAt: a.createdAt.toISOString(),
    })),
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
