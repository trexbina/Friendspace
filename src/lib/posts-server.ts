import { Prisma } from "@prisma/client";
import type { FeedPost } from "@/components/PostFeed";
import { lockFiles } from "./group-files";
import { canReadGroup, contentGroupSelect, toContentGroup, type Viewer } from "./groups-server";
import { prisma } from "./prisma";
import { resolveAvatarUrl } from "./uploads";

/** Posts are on a person's wall, or on the wall of a group when they have a `groupId`. */
export const feedPostInclude = (viewerId: number | null) =>
  ({
    author: { select: { id: true, firstname: true, lastname: true, profilePic: true } },
    wallOwner: { select: { firstname: true, lastname: true } },
    group: { select: { id: true, isPrivate: true } },
    likes: { where: { userId: viewerId ?? 0 }, select: { id: true } },
    _count: { select: { likes: true, comments: true } },
  }) satisfies Prisma.PostInclude;

export function toFeedPost(
  p: Prisma.PostGetPayload<{ include: ReturnType<typeof feedPostInclude> }>
): FeedPost {
  return {
    id: p.id,
    wallOwnerId: p.wallOwnerId,
    wallOwnerName: `${p.wallOwner.firstname} ${p.wallOwner.lastname}`.trim(),
    authorId: p.authorId,
    authorName: `${p.author.firstname} ${p.author.lastname}`.trim(),
    authorAvatar: resolveAvatarUrl(p.author.profilePic),
    content: p.content,
    image: lockFiles(p.image, p.group),
    videoPath: lockFiles(p.videoPath, p.group),
    createdAt: p.createdAt.toISOString(),
    likesCount: p._count.likes,
    commentsCount: p._count.comments,
    liked: p.likes.length > 0,
  };
}

/** A post the viewer may see, with what their role in its group allows, or null. */
export async function postForViewer(id: number, viewer: Viewer) {
  const post = await prisma.post.findUnique({
    where: { id },
    include: { group: contentGroupSelect(viewer?.id ?? null) },
  });
  if (!post) return null;
  const group = toContentGroup(post.group);
  // The wall of a person is for people who are logged in.
  if (group ? !canReadGroup(group, viewer) : !viewer) return null;
  return { ...post, group };
}
