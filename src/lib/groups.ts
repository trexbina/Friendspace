export const GROUP_NAME_MAX = 80;
export const GROUP_DESCRIPTION_MAX = 1000;
export const GROUP_ROLE_NAME_MAX = 30;
export const GROUP_MAX_ROLES = 12;

/** What a role can allow. The owner can always do everything. */
export const GROUP_PERMISSIONS = [
  { id: "threads", label: "Post on the wall and in Threads" },
  { id: "spaces", label: "Post Share Spaces" },
  { id: "comment", label: "Comment and vote" },
  { id: "moderate", label: "Delete posts and comments of others" },
  { id: "members", label: "Invite, approve and remove members" },
  { id: "settings", label: "Change the group's name, cover and settings" },
] as const;
export type GroupPermission = (typeof GROUP_PERMISSIONS)[number]["id"];

/** Someone with one of these helps to run the group, so only the owner can remove them. */
const STAFF: readonly GroupPermission[] = ["moderate", "members", "settings"];

export interface GroupRole {
  /** "admin" and "member" always exist. Others are made by the owner. */
  id: string;
  name: string;
  can: GroupPermission[];
}

/** "invited" waits for the person, "requested" waits for the group. */
export type GroupStatus = "active" | "invited" | "requested";

/** What a thread or page needs to know about its group. */
export interface ContentGroup {
  id: number;
  name: string;
  isPrivate: boolean;
  isMember: boolean;
  /** What the viewer's role allows. Empty for people who are not members. */
  can: GroupPermission[];
}

export interface GroupSettings {
  name: string;
  description: string;
  isPrivate: boolean;
  hasWall: boolean;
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
  my: { role: string; status: GroupStatus; can: GroupPermission[] } | null;
}

export interface GroupDetail extends GroupSummary {
  /** Whether the viewer may see what is inside. */
  canRead: boolean;
  requestsCount: number;
  /** Empty when the viewer may not see what is inside. */
  roles: GroupRole[];
}

export interface GroupMemberItem {
  id: number;
  fullName: string;
  avatarUrl: string;
  /** "owner" or the id of a role. */
  role: string;
  status: GroupStatus;
}

export const DEFAULT_GROUP: GroupSettings = {
  name: "",
  description: "",
  isPrivate: true,
  hasWall: true,
  hasThreads: true,
  hasSpaces: true,
};

const ALL = GROUP_PERMISSIONS.map((p) => p.id);
export const DEFAULT_ROLES: readonly GroupRole[] = [
  { id: "admin", name: "Admin", can: ALL },
  { id: "member", name: "Member", can: ["threads", "spaces", "comment"] },
];

/** Reads stored or sent roles. Admin and Member are always there, first and last. */
export function sanitizeRoles(raw: unknown): GroupRole[] {
  const custom: GroupRole[] = [];
  const builtIn = new Map(DEFAULT_ROLES.map((r) => [r.id, r]));
  for (const entry of Array.isArray(raw) ? raw : []) {
    const id = typeof entry?.id === "string" ? entry.id : "";
    const can = ALL.filter((p) => Array.isArray(entry?.can) && entry.can.includes(p));
    const standard = builtIn.get(id);
    if (standard) {
      builtIn.set(id, { ...standard, can });
      continue;
    }
    const name =
      typeof entry?.name === "string"
        ? entry.name.replace(/\s+/g, " ").trim().slice(0, GROUP_ROLE_NAME_MAX)
        : "";
    if (!name || !/^r_[\w-]{1,20}$/.test(id) || custom.some((r) => r.id === id)) continue;
    if (custom.length < GROUP_MAX_ROLES - builtIn.size) custom.push({ id, name, can });
  }
  return [builtIn.get("admin")!, ...custom, builtIn.get("member")!];
}

export function rolePermissions(roles: readonly GroupRole[], role: string): GroupPermission[] {
  if (role === "owner") return ALL;
  // A role that was deleted counts as Member.
  return (roles.find((r) => r.id === role) ?? roles.find((r) => r.id === "member"))?.can ?? [];
}

export const isStaff = (can: readonly GroupPermission[]) => can.some((p) => STAFF.includes(p));

export const toContent = (group: GroupSummary): ContentGroup => ({
  id: group.id,
  name: group.name,
  isPrivate: group.isPrivate,
  isMember: group.my?.status === "active",
  can: group.my?.can ?? [],
});

/** Why the viewer can't comment or vote, or null when they can. Outside groups everyone can. */
export function talkBlock(group: ContentGroup | null): string | null {
  if (!group || group.can.includes("comment")) return null;
  return group.isMember
    ? "Your role in this group can't comment or vote."
    : "Join the group to comment and vote.";
}
