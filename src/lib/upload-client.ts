import { upload } from "@vercel/blob/client";
import type { UploadPurpose } from "@/lib/upload-purposes";

/**
 * Sends a form that may contain files.
 *
 * With Vercel Blob configured, files go straight from the browser to Blob and
 * the API receives a small reference instead, because Vercel rejects request
 * bodies over 4.5 MB. Without it (local development) the form is sent as is.
 */
export async function sendForm(
  url: string,
  form: FormData,
  purposes: Record<string, UploadPurpose>,
  method: "POST" | "PATCH" = "POST",
  // Progress (0 to 100) is only known for files that go straight to Blob.
  { onProgress, signal }: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {}
): Promise<Response> {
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
