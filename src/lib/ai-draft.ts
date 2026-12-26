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

export interface AiConnectionInfo {
  id: number;
  name: string | null;
  lastUsedAt: string | null;
}

export interface AiStatus {
  connections: AiConnectionInfo[];
  draft: { connectionId: number; at: string; from: string; content: AiDraft } | null;
}
