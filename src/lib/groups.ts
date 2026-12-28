export const GROUP_NAME_MAX = 80;
export const GROUP_DESCRIPTION_MAX = 1000;

export type GroupRole = "owner" | "admin" | "member";
/** "invited" waits for the person, "requested" waits for an admin of the group. */
export type GroupStatus = "active" | "invited" | "requested";

/** What a thread or page needs to know about its group. */
export interface ContentGroup {
  id: number;
  name: string;
  isPrivate: boolean;
  /** Active members can post, comment and vote. */
  canPost: boolean;
  /** Owners and admins of the group. */
  canManage: boolean;
}

export interface GroupSettings {
  name: string;
  description: string;
  isPrivate: boolean;
  hasThreads: boolean;
  hasSpaces: boolean;
}

export interface GroupSummary extends GroupSettings {
  id: number;
  coverImage: string | null;
  /** Which part of the picture shows, from 0 (top) to 100 (bottom). */
  coverPosition: number;
  membersCount: number;
  /** The viewer's own place in the group. */
  my: { role: GroupRole; status: GroupStatus } | null;
}

export interface GroupDetail extends GroupSummary {
  /** Whether the viewer may see what is inside. */
  canRead: boolean;
  requestsCount: number;
}

export interface GroupMemberItem {
  id: number;
  fullName: string;
  avatarUrl: string;
  role: GroupRole;
  status: GroupStatus;
}

export const DEFAULT_GROUP: GroupSettings = {
  name: "",
  description: "",
  isPrivate: true,
  hasThreads: true,
  hasSpaces: true,
};

export const isGroupManager = (my: GroupSummary["my"]): boolean =>
  my?.status === "active" && my.role !== "member";
