/** What an AI app can send. The user reviews it in the editor and publishes. */
export interface AiDraft {
  title: string;
  tagline: string;
  category: string;
  description: string;
  sections: Array<{ title: string; content: string }>;
  /** Empty when the AI left the look alone. */
  theme: string;
  /** The page this changes. Missing or null for a new page. */
  pageId?: number | null;
}

/** A thread an AI app wrote. The user reviews it in the thread editor. */
export interface AiThreadDraft {
  title: string;
  /** Empty when the AI left the topic alone. */
  topic: string;
  /** Markdown, see thread-markdown.ts. */
  content: string;
  /** Empty when the AI left the look alone. */
  theme: string;
  /** The thread this changes, or null for a new one. */
  threadId: number | null;
}

export interface WaitingDraft<T> {
  connectionId: number;
  at: string;
  from: string;
  content: T;
}

export interface AiConnectionInfo {
  id: number;
  name: string | null;
  lastUsedAt: string | null;
}

export interface AiStatus {
  connections: AiConnectionInfo[];
  draft: WaitingDraft<AiDraft> | null;
  threadDraft: WaitingDraft<AiThreadDraft> | null;
}
