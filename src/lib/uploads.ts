import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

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

export const SHARE_SPACE_MIME_TYPES = new Map<string, string>([
  ...IMAGE_MIME_TYPES.entries(),
  ...VIDEO_MIME_TYPES.entries(),
  ...DOCUMENT_MIME_TYPES.entries(),
]);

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
  file: File,
  subdir: string,
  allowedMimes: Map<string, string>,
  maxBytes: number,
  prefix = "file"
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

  const safeSubdir = subdir
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");
  const targetDir = path.resolve(UPLOADS_ROOT, safeSubdir);
  if (!targetDir.startsWith(UPLOADS_ROOT)) {
    throw new Error("Invalid upload destination.");
  }
  await fs.mkdir(targetDir, { recursive: true });

  const randomHex = crypto.randomBytes(8).toString("hex");
  const filename = `${prefix}_${Date.now()}_${randomHex}.${ext}`;
  const targetPath = path.join(targetDir, filename);

  const arrayBuffer = await file.arrayBuffer();
  await fs.writeFile(targetPath, Buffer.from(arrayBuffer));

  return {
    url: `/api/uploads/${safeSubdir}/${filename}`,
    filename,
    mimeType: mime || getMimeTypeForPath(filename),
  };
}

export async function deleteUploadedFile(fileUrl: string | null | undefined): Promise<void> {
  if (!fileUrl) return;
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
