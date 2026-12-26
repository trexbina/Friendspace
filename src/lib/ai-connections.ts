import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";

export const MAX_AI_CONNECTIONS = 5;
const DAY = 24 * 60 * 60 * 1000;

export function newAiToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashAiToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** An unused link works for a day. A used one stops after 90 quiet days. */
export function liveConnection(): Prisma.AiConnectionWhereInput {
  const now = Date.now();
  return {
    OR: [
      { lastUsedAt: null, createdAt: { gt: new Date(now - DAY) } },
      { lastUsedAt: { gt: new Date(now - 90 * DAY) } },
    ],
  };
}

export function friendlyClientName(name: unknown): string {
  const text = typeof name === "string" ? name.trim() : "";
  if (/claude|anthropic/i.test(text)) return "Claude";
  if (/openai|chatgpt/i.test(text)) return "ChatGPT";
  return text.slice(0, 40) || "AI app";
}
