import { upload } from "@vercel/blob/client";
import type { UploadPurpose } from "@/lib/upload-purposes";

/** The picture types the server keeps. */
const KEPT_IMAGES = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];

/** Turns other pictures the browser can show, such as SVG, AVIF, ICO and BMP, into PNG. */
async function usableFile(file: File): Promise<File> {
  const isImage = file.type.startsWith("image/") || /\.(heic|heif|avif|svg|ico|bmp)$/i.test(file.name);
  if (!isImage || KEPT_IMAGES.includes(file.type)) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // An SVG can be drawn at any size, and may not name one.
    const width = img.naturalWidth || 512;
    const height = img.naturalHeight || 512;
    const longest = Math.max(width, height);
    const scale = file.type === "image/svg+xml" ? 1024 / longest : Math.min(1, 2048 / longest);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
    if (!png) throw new Error("No picture");
    return new File([png], `${file.name.replace(/\.[^.]*$/, "") || "picture"}.png`, {
      type: "image/png",
    });
  } catch {
    throw new Error(`"${file.name}" can't be used here. Please choose a JPG, PNG, GIF or WebP picture.`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Sends a form that may contain files.
 *
 * With Vercel Blob configured, files go straight from the browser to Blob and
 * the API receives a small reference instead, because Vercel rejects request
 * bodies over 4.5 MB. Without it (local development) the form is sent as is.
 */
export async function sendForm(
  url: string,
  original: FormData,
  purposes: Record<string, UploadPurpose>,
  method: "POST" | "PATCH" = "POST",
  // Progress (0 to 100) is only known for files that go straight to Blob.
  { onProgress, signal }: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {}
): Promise<Response> {
  const form = new FormData();
  for (const [field, value] of original.entries()) {
    form.append(field, value instanceof File && value.size > 0 ? await usableFile(value) : value);
  }
  const hasFiles = Array.from(form.values()).some((v) => v instanceof File && v.size > 0);
  if (!hasFiles) return fetch(url, { method, body: form, signal });

  const target = await fetch("/api/blob-upload", { cache: "no-store", signal }).then((r) => r.json());
  if (!target.enabled) return fetch(url, { method, body: form, signal });

  const out = new FormData();
  for (const [field, value] of form.entries()) {
    const purpose = purposes[field];
    if (!(value instanceof File) || value.size === 0 || !purpose) {
      out.append(field, value);
      continue;
    }
    const safeName = value.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-100) || "file";
    const blob = await upload(`uploads/${target.userId}/${purpose}/${safeName}`, value, {
      access: "public",
      handleUploadUrl: "/api/blob-upload",
      // Without a usable browser type, Blob infers it from the file extension.
      contentType:
        value.type && value.type !== "application/octet-stream" ? value.type : undefined,
      multipart: value.size > 20 * 1024 * 1024,
      abortSignal: signal,
      onUploadProgress: onProgress && ((e) => onProgress(Math.round(e.percentage))),
    });
    out.append(field, JSON.stringify({ blobUrl: blob.url, name: value.name }));
  }
  return fetch(url, { method, body: out, signal });
}
