/** Biggest picture or document in a chat message. */
export const CHAT_MAX_BYTES = 20 * 1024 * 1024;

const IMAGES = ["jpg", "jpeg", "jfif", "png", "gif", "webp"];
const SHEETS = ["xls", "xlsx", "csv", "ods"];
const DOCUMENTS = ["pdf", "doc", "docx", "ppt", "pptx", "txt", "md", ...SHEETS];

/** For the file picker. */
export const CHAT_ACCEPT = [...IMAGES, ...DOCUMENTS].map((ext) => `.${ext}`).join(",");

const extension = (name: string) => name.split(/[?#]/)[0].split(".").pop()?.toLowerCase() ?? "";

export const isChatImage = (name: string) => IMAGES.includes(extension(name));

/** Matches the kinds that AttachmentKindIcon draws. */
export function chatFileKind(name: string): "pdf" | "sheet" | "file" {
  const ext = extension(name);
  return ext === "pdf" ? "pdf" : SHEETS.includes(ext) ? "sheet" : "file";
}

/** Why a file cannot be sent, or null when it can. */
export function chatFileError(name: string, size: number): string | null {
  if (![...IMAGES, ...DOCUMENTS].includes(extension(name))) {
    return "You can send pictures, PDF, Word, Excel, PowerPoint and text files.";
  }
  if (size > CHAT_MAX_BYTES) return "This file is too big. The limit is 20 MB.";
  return null;
}
