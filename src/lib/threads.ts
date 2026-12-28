import type { ContentGroup } from "./groups";
import { DEFAULT_SHARE_DESIGN, ShareSpaceDesign, sanitizeShareDesign } from "./sharespace";
import type { ThreadNode } from "./thread-doc";

export const THREAD_TOPICS = [
  "General",
  "Questions",
  "Stories",
  "News",
  "Life",
  "School",
  "Tech",
  "Games",
  "Music",
  "Art",
] as const;

export const THREAD_SORTS = [
  { value: "hot", label: "Hot" },
  { value: "new", label: "New" },
  { value: "top", label: "Top" },
] as const;
export type ThreadSort = (typeof THREAD_SORTS)[number]["value"];

export const parseThreadSort = (raw: unknown): ThreadSort =>
  THREAD_SORTS.find((s) => s.value === raw)?.value ?? "hot";

export const THREAD_TITLE_MAX = 200;
export const THREAD_COMMENT_MAX = 5000;

/** Threads share the looks of Share Space, and can also go without a cover. */
export interface ThreadDesign extends ShareSpaceDesign {
  cover: "none" | "color" | "photo";
}

export const DEFAULT_THREAD_DESIGN: ThreadDesign = { ...DEFAULT_SHARE_DESIGN, cover: "none" };

export function sanitizeThreadDesign(raw: unknown): ThreadDesign {
  const cover = (raw as ThreadDesign | null)?.cover;
  return {
    ...sanitizeShareDesign(raw),
    cover: cover === "color" || cover === "photo" ? cover : "none",
  };
}

export type VoteValue = 1 | 0 | -1;

export interface VoteCounts {
  up: number;
  down: number;
}

export interface ThreadAuthor {
  id: number;
  fullName: string;
  avatarUrl: string;
}

export interface ThreadSummary {
  id: number;
  title: string;
  topic: string;
  excerpt: string;
  thumbnail: string | null;
  /** Upvotes minus downvotes, for sorting. */
  score: number;
  votes: VoteCounts;
  myVote: VoteValue;
  commentsCount: number;
  createdAt: string;
  editedAt: string | null;
  author: ThreadAuthor;
  /** Null for a thread that is open to everyone. */
  group: ContentGroup | null;
}

export interface ThreadDetail extends ThreadSummary {
  content: ThreadNode;
  coverImage: string | null;
  design: ThreadDesign;
  allowComments: boolean;
}

export interface ThreadCommentItem {
  id: number;
  parentId: number | null;
  /** Null when the comment was deleted. */
  author: ThreadAuthor | null;
  text: string;
  /** Upvotes minus downvotes, for sorting. */
  score: number;
  votes: VoteCounts;
  myVote: VoteValue;
  createdAt: string;
}

/**
 * Votes count most for the first ones, and newer threads start higher:
 * ten times the votes is worth about 12.5 hours.
 */
export function threadHotRank(score: number, createdAt: Date): number {
  return Math.sign(score) * Math.log10(Math.max(Math.abs(score), 1)) + createdAt.getTime() / 45_000_000;
}
