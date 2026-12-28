import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { del, head, put } from "@vercel/blob";
import { SHARE_SPACE_MAX_BYTES } from "@/lib/sharespace";
import { CHAT_MAX_BYTES } from "@/lib/chat-files";
import type { UploadPurpose } from "@/lib/upload-purposes";

export const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

export const IMAGE_MIME_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/png", "png"],
  ["image/gif", "gif"],
  ["image/webp", "webp"],
]);

export const VIDEO_MIME_TYPES = new Map<string, string>([
  ["video/mp4", "mp4"],
  ["video/webm", "webm"],
  ["video/ogg", "ogg"],
  ["video/quicktime", "mov"],
  ["video/x-matroska", "mkv"],
]);

export const AUDIO_MIME_TYPES = new Map<string, string>([
  ["audio/mpeg", "mp3"],
  ["audio/mp3", "mp3"],
  ["audio/wav", "wav"],
  ["audio/x-wav", "wav"],
  ["audio/ogg", "ogg"],
  ["audio/webm", "webm"],
  ["audio/aac", "aac"],
  ["audio/flac", "flac"],
  ["audio/x-flac", "flac"],
  ["audio/mp4", "m4a"],
  ["audio/x-m4a", "m4a"],
]);

export const DOCUMENT_MIME_TYPES = new Map<string, string>([
  ["application/pdf", "pdf"],
  ["text/csv", "csv"],
  ["application/csv", "csv"],
  ["application/vnd.ms-excel", "xls"],
  [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "xlsx",
  ],
  ["application/vnd.oasis.opendocument.spreadsheet", "ods"],
  ["application/msword", "doc"],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "docx",
  ],
  ["application/vnd.ms-powerpoint", "ppt"],
  [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "pptx",
  ],
  ["text/plain", "txt"],
  ["text/markdown", "md"],
]);

export const CHAT_MIME_TYPES = new Map<string, string>([
  ...IMAGE_MIME_TYPES.entries(),
  ...DOCUMENT_MIME_TYPES.entries(),
]);

export const SHARE_SPACE_MIME_TYPES = new Map<string, string>([
  ...IMAGE_MIME_TYPES.entries(),
  ...VIDEO_MIME_TYPES.entries(),
  ...DOCUMENT_MIME_TYPES.entries(),
]);

const MB = 1024 * 1024;

export const UPLOAD_RULES: Record<
  UploadPurpose,
  { mimes: Map<string, string>; maxBytes: number }
> = {
  "post-image": { mimes: IMAGE_MIME_TYPES, maxBytes: 10 * MB },
  "post-video": { mimes: VIDEO_MIME_TYPES, maxBytes: 50 * MB },
  chat: { mimes: CHAT_MIME_TYPES, maxBytes: CHAT_MAX_BYTES },
  album: { mimes: IMAGE_MIME_TYPES, maxBytes: 10 * MB },
  profile_photos: { mimes: IMAGE_MIME_TYPES, maxBytes: 10 * MB },
  cover_photos: { mimes: IMAGE_MIME_TYPES, maxBytes: 15 * MB },
  background_images: { mimes: IMAGE_MIME_TYPES, maxBytes: 20 * MB },
  profile_music: { mimes: AUDIO_MIME_TYPES, maxBytes: 50 * MB },
  "sharespace-design": { mimes: IMAGE_MIME_TYPES, maxBytes: 15 * MB },
  "sharespace-files": { mimes: SHARE_SPACE_MIME_TYPES, maxBytes: SHARE_SPACE_MAX_BYTES },
  threads: { mimes: IMAGE_MIME_TYPES, maxBytes: 10 * MB },
  "group-covers": { mimes: IMAGE_MIME_TYPES, maxBytes: 15 * MB },
};

export function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** Path of a file in this app's own Blob store, or null for any other URL. */
function ownBlobPath(url: string): string | null {
  // Token format: vercel_blob_rw_<storeId>_<secret>
  const storeId = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3]?.toLowerCase();
  if (!storeId) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" &&
      u.hostname === `${storeId}.public.blob.vercel-storage.com` &&
      u.pathname.startsWith("/uploads/")
      ? u.pathname
      : null;
  } catch {
    return null;
  }
}

/** True for the address of any file this app stored. */
export const isOwnUpload = (url: string): boolean =>
  !url.includes("..") && (url.startsWith("/api/uploads/") || ownBlobPath(url) !== null);

/** True if the value points at a file this app stored for the given purpose. */
export function isStoredUpload(value: unknown, purpose: UploadPurpose): value is string {
  if (typeof value !== "string" || value.length > 500) return false;
  return (
    value.startsWith(`/api/uploads/${purpose}/`) ||
    Boolean(ownBlobPath(value)?.includes(`/${purpose}/`))
  );
}

/**
 * True for a picture this user uploaded for Share Space text. Texts are typed by
 * users, so check this before deleting a file that a text names.
 */
export function isOwnShareImage(url: string, userId: number): boolean {
  if (url.includes("..")) return false;
  return (
    url.startsWith(`/api/uploads/sharespace/${userId}/design/text_`) ||
    Boolean(ownBlobPath(url)?.startsWith(`/uploads/${userId}/sharespace-design/`))
  );
}

/** True for a picture this user uploaded for a thread. */
export function isOwnThreadImage(url: string, userId: number): boolean {
  if (url.includes("..")) return false;
  return (
    url.startsWith(`/api/uploads/threads/${userId}/`) ||
    Boolean(ownBlobPath(url)?.startsWith(`/uploads/${userId}/threads/`))
  );
}

/** A file the browser already uploaded to Vercel Blob. */
export interface RemoteUpload {
  blobUrl: string;
  name: string;
  size: number;
  type: string;
}

export type IncomingUpload = File | RemoteUpload;

async function parseUpload(
  entry: FormDataEntryValue | null,
  userId: number
): Promise<IncomingUpload | null> {
  if (!entry) return null;
  if (entry instanceof File) return entry.size > 0 ? entry : null;

  let ref: { blobUrl?: unknown; name?: unknown };
  try {
    ref = JSON.parse(entry);
  } catch {
    return null;
  }
  if (typeof ref?.blobUrl !== "string") return null;
  if (!ownBlobPath(ref.blobUrl)?.startsWith(`/uploads/${userId}/`)) {
    throw new Error("Invalid upload reference.");
  }
  // Size and type come from Blob, never from the client.
  const meta = await head(ref.blobUrl);
  return {
    blobUrl: meta.url,
    name: typeof ref.name === "string" ? ref.name : path.basename(meta.pathname),
    size: meta.size,
    type: meta.contentType.split(";")[0].trim(),
  };
}

export async function readUpload(form: FormData, field: string, userId: number) {
  return parseUpload(form.get(field), userId);
}

export async function readUploads(form: FormData, field: string, userId: number) {
  const parsed = await Promise.all(form.getAll(field).map((e) => parseUpload(e, userId)));
  return parsed.filter((u): u is IncomingUpload => u !== null);
}

export function classifyShareAttachmentKind(
  mimeType: string,
  filename: string
): "image" | "video" | "pdf" | "sheet" | "file" {
  const mime = mimeType.toLowerCase();
  const ext = path.extname(filename).replace(".", "").toLowerCase();
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) {
    return "image";
  }
  if (mime.startsWith("video/") || ["mp4", "webm", "ogg", "mov", "mkv"].includes(ext)) {
    return "video";
  }
  if (mime === "application/pdf" || ext === "pdf") {
    return "pdf";
  }
  if (
    ["xlsx", "xls", "csv", "ods"].includes(ext) ||
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    mime.includes("csv")
  ) {
    return "sheet";
  }
  return "file";
}

export function resolveAvatarUrl(profilePic: string | null | undefined): string {
  if (!profilePic) return "/images/default-avatar.svg";
  if (profilePic.startsWith("/") || profilePic.startsWith("http")) return profilePic;
  return `/api/uploads/profile_photos/${profilePic}`;
}

export function resolveCoverUrl(coverPhoto: string | null | undefined): string {
  if (!coverPhoto) return "/images/default-cover.svg";
  if (coverPhoto.startsWith("/") || coverPhoto.startsWith("http")) return coverPhoto;
  return `/api/uploads/cover_photos/${coverPhoto}`;
}

export async function saveUploadedFile(
  file: IncomingUpload,
  subdir: string,
  allowedMimes: Map<string, string>,
  maxBytes: number,
  prefix = "file"
): Promise<{ url: string; filename: string; mimeType: string }> {
  try {
    return await storeUpload(file, subdir, allowedMimes, maxBytes, prefix);
  } catch (err) {
    // The browser already stored this one, so a rejected file must be removed.
    if (!(file instanceof File)) await deleteUploadedFile(file.blobUrl);
    throw err;
  }
}

async function storeUpload(
  file: IncomingUpload,
  subdir: string,
  allowedMimes: Map<string, string>,
  maxBytes: number,
  prefix: string
): Promise<{ url: string; filename: string; mimeType: string }> {
  if (!file || file.size === 0) {
    throw new Error("No file selected or file is empty.");
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`File exceeds maximum allowed size of ${mb} MB.`);
  }
  const mime = (file.type || "").toLowerCase();
  const extFromMime = allowedMimes.get(mime);
  const extFromName = path.extname(file.name || "").replace(".", "").toLowerCase();
  const allowedExts = new Set(allowedMimes.values());

  let ext = extFromMime;
  if (!ext && allowedExts.has(extFromName)) {
    ext = extFromName;
  }
  if (!ext) {
    throw new Error(`Unsupported file type: ${mime || extFromName || "unknown"}`);
  }

  if (!(file instanceof File)) {
    return { url: file.blobUrl, filename: path.basename(file.blobUrl), mimeType: mime };
  }

  const safeSubdir = subdir
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");
  const randomHex = crypto.randomBytes(8).toString("hex");
  const filename = `${prefix}_${Date.now()}_${randomHex}.${ext}`;
  const mimeType = mime || getMimeTypeForPath(filename);

  if (blobEnabled()) {
    const blob = await put(`uploads/server/${safeSubdir}/${filename}`, file, {
      access: "public",
      contentType: mimeType,
    });
    return { url: blob.url, filename, mimeType };
  }
  if (process.env.VERCEL) {
    throw new Error("File storage is not set up. Connect a Vercel Blob store to this project.");
  }

  const targetDir = path.resolve(UPLOADS_ROOT, safeSubdir);
  if (!targetDir.startsWith(UPLOADS_ROOT)) {
    throw new Error("Invalid upload destination.");
  }
  await fs.mkdir(targetDir, { recursive: true });

  const targetPath = path.join(targetDir, filename);

  const arrayBuffer = await file.arrayBuffer();
  await fs.writeFile(targetPath, Buffer.from(arrayBuffer));

  return {
    url: `/api/uploads/${safeSubdir}/${filename}`,
    filename,
    mimeType,
  };
}

export async function deleteUploadedFile(fileUrl: string | null | undefined): Promise<void> {
  if (!fileUrl) return;
  if (ownBlobPath(fileUrl)) {
    try {
      await del(fileUrl);
    } catch (err) {
      console.warn("Could not delete blob:", err);
    }
    return;
  }
  const prefix = "/api/uploads/";
  if (!fileUrl.startsWith(prefix)) return;

  const rel = fileUrl.slice(prefix.length);
  const target = path.resolve(UPLOADS_ROOT, rel);
  if (!target.startsWith(UPLOADS_ROOT + path.sep)) return;

  try {
    await fs.unlink(target);
  } catch {
    // ignore missing file
  }
}

export async function getStoredFileSize(url: string | null): Promise<number> {
  if (!url) return 0;
  try {
    if (ownBlobPath(url)) return (await head(url)).size;
    const prefix = "/api/uploads/";
    if (!url.startsWith(prefix)) return 0;
    const resolved = path.resolve(UPLOADS_ROOT, url.slice(prefix.length));
    if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) return 0;
    const stat = await fs.stat(resolved);
    return stat.isFile() ? stat.size : 0;
  } catch {
    return 0;
  }
}

export async function deleteUploadDir(subdir: string): Promise<void> {
  const safeSubdir = subdir
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");
  if (!safeSubdir) return;
  const target = path.resolve(UPLOADS_ROOT, safeSubdir);
  if (!target.startsWith(UPLOADS_ROOT + path.sep)) return;
  try {
    await fs.rm(target, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

export function getMimeTypeForPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".gif":
      return "image/gif";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    case ".mp4":
      return "video/mp4";
    case ".webm":
      return "video/webm";
    case ".ogg":
      return "video/ogg";
    case ".mov":
      return "video/quicktime";
    case ".mkv":
      return "video/x-matroska";
    case ".mp3":
      return "audio/mpeg";
    case ".wav":
      return "audio/wav";
    case ".m4a":
      return "audio/mp4";
    case ".aac":
      return "audio/aac";
    case ".flac":
      return "audio/flac";
    case ".pdf":
      return "application/pdf";
    case ".csv":
      return "text/csv; charset=utf-8";
    case ".xls":
      return "application/vnd.ms-excel";
    case ".xlsx":
      return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    case ".ods":
      return "application/vnd.oasis.opendocument.spreadsheet";
    case ".doc":
      return "application/msword";
    case ".docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case ".ppt":
      return "application/vnd.ms-powerpoint";
    case ".pptx":
      return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    case ".txt":
    case ".md":
      return "text/plain; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}
