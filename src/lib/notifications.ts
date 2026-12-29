import { prisma } from "./prisma";
import { emitNotification } from "./realtime";
import { resolveAvatarUrl } from "./uploads";

export type NotificationType =
  | "like"
  | "comment"
  | "friend_request"
  | "friend_accept"
  | "tag"
  | "posted"
  | "share_upvote"
  | "share_comment"
  | "thread_upvote"
  | "thread_comment"
  | "thread_reply"
  | "group_invite"
  | "group_request"
  | "group_accept";

/** Where a post stands: on the wall of a person or of a group. */
export interface PostPlace {
  wallOwnerId: number;
  groupId: number | null;
}

/** Types whose reference is a post on a wall. */
export const POST_NOTICES = ["like", "comment", "tag", "posted"];

export function buildNotificationTarget(
  notification: {
    userId: number;
    actorId: number;
    type: string;
    referenceId: number | null;
  },
  post?: PostPlace | null
): string {
  switch (notification.type) {
    case "like":
    case "tag":
    case "posted":
    case "comment": {
      if (!notification.referenceId) return "/dashboard";
      if (post?.groupId) {
        return `/groups/${post.groupId}?tab=wall&highlight_post=${notification.referenceId}`;
      }
      const wallOwner = post?.wallOwnerId ?? notification.userId;
      if (wallOwner === notification.userId) {
        return `/dashboard?highlight_post=${notification.referenceId}`;
      }
      return `/profile/${wallOwner}?highlight_post=${notification.referenceId}`;
    }
    case "share_upvote":
    case "share_comment":
      return notification.referenceId
        ? `/sharespace/${notification.referenceId}`
        : "/sharespace";
    case "thread_upvote":
      return notification.referenceId ? `/threads/${notification.referenceId}` : "/threads";
    case "thread_comment":
    case "thread_reply":
      return notification.referenceId
        ? `/threads/${notification.referenceId}#comments`
        : "/threads";
    case "group_invite":
    case "group_accept":
      return notification.referenceId ? `/groups/${notification.referenceId}` : "/groups";
    case "group_request":
      return notification.referenceId ? `/groups/${notification.referenceId}?tab=members` : "/groups";
    case "friend_request":
      return "/friends#requests";
    case "friend_accept":
      return `/profile/${notification.actorId}`;
    default:
      return "/activity";
  }
}

export async function createNotification(params: {
  userId: number;
  actorId: number;
  type: NotificationType;
  referenceId?: number | null;
  message: string;
  post?: PostPlace;
}): Promise<void> {
  if (params.userId === params.actorId) return;

  try {
    const created = await prisma.notification.create({
      data: {
        userId: params.userId,
        actorId: params.actorId,
        type: params.type,
        referenceId: params.referenceId ?? null,
        message: params.message,
      },
      include: {
        actor: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
      },
    });

    const target = buildNotificationTarget(created, params.post);
    emitNotification(params.userId, {
      id: created.id,
      type: created.type,
      message: created.message,
      createdAt: created.createdAt.toISOString(),
      isRead: created.isRead,
      referenceId: created.referenceId,
      actor: {
        id: created.actor.id,
        name: `${created.actor.firstname} ${created.actor.lastname}`.trim(),
        profilePic: resolveAvatarUrl(created.actor.profilePic),
      },
      target,
    });
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}

export async function areFriends(userA: number, userB: number): Promise<boolean> {
  if (userA === userB) return true;
  const [u1, u2] = userA < userB ? [userA, userB] : [userB, userA];
  const row = await prisma.friendship.findUnique({
    where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
    select: { id: true },
  });
  return Boolean(row);
}
