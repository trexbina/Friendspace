import crypto from "crypto";
import { jwtSecret } from "./auth";
import { isOwnUpload } from "./uploads";

/**
 * Files of private groups are stored like all others, at a long random address.
 * Members never see that address: they get one of our own, which checks at every
 * request that they are still in the group. It holds the real address, encrypted.
 */
const PREFIX = "/api/group-files/";
const RAW =
  /(?:https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/uploads\/|\/api\/uploads\/)[^\s()"'<>\\]+/g;
const LOCKED = /\/api\/group-files\/([\w-]+)/g;
/** Profile pictures and covers are public, also those of members. */
const GROUP_CONTENT = /\/(?:post-image|post-video|threads|sharespace|sharespace-design|sharespace-files)\//;

const key = (use: string) =>
  crypto.createHmac("sha256", jwtSecret()).update(`group-files:${use}`).digest();

function encrypt(text: string): string {
  // The same file always gets the same address, so drafts and saved text can be compared.
  const iv = crypto.createHmac("sha256", key("iv")).update(text).digest().subarray(0, 12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key("text"), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** The group and real address behind one of our addresses, or null when it was not made by us. */
export function readFileToken(token: string): { groupId: number; url: string } | null {
  try {
    const data = Buffer.from(token, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key("text"), data.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(data.subarray(12, 28));
    const text = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString();
    const at = text.indexOf("|");
    const url = text.slice(at + 1);
    return isOwnUpload(url) ? { groupId: Number(text.slice(0, at)), url } : null;
  } catch {
    return null;
  }
}

/** Hides the real address of every file in a value that goes to the browser or an AI app. */
export function lockFiles<T>(value: T, group: { id: number; isPrivate: boolean } | null): T {
  if (!group?.isPrivate) return value;
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") {
      return v.replace(RAW, (url) =>
        GROUP_CONTENT.test(url) && isOwnUpload(url) ? PREFIX + encrypt(`${group.id}|${url}`) : url
      );
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      return Object.fromEntries(Object.entries(v).map(([k, child]) => [k, walk(child)]));
    }
    return v;
  };
  return walk(value) as T;
}

/**
 * Turns our addresses back into the real ones before saving. Only for files of the
 * group it is saved in: elsewhere that would open a private file to everyone.
 */
export function unlockFiles(text: string, groupId: number | null): string {
  if (groupId === null) return text;
  return text.replace(LOCKED, (whole, token) => {
    const file = readFileToken(token);
    return file?.groupId === groupId ? file.url : whole;
  });
}
