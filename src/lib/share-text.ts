/**
 * Share Space text can hold pictures, stored as ![caption](url).
 * Only files this app stored count as pictures. Anything else stays plain text.
 */
const IMAGE =
  /!\[([^\]\n]*)\]\(((?:\/api\/uploads\/|https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/uploads\/)[^\s()"<>]+)\)/g;

export type ShareTextPart =
  | { type: "text"; text: string }
  | { type: "image"; url: string; caption: string };

export function parseShareText(value: string): ShareTextPart[] {
  const parts: ShareTextPart[] = [];
  let at = 0;
  for (const m of value.matchAll(IMAGE)) {
    // The line breaks around a picture would only add empty space.
    const text = value.slice(at, m.index).replace(/^[\r\n]+|[\r\n]+$/g, "");
    if (text.trim()) parts.push({ type: "text", text });
    parts.push({ type: "image", caption: m[1], url: m[2] });
    at = m.index + m[0].length;
  }
  const rest = at === 0 ? value : value.slice(at).replace(/^[\r\n]+/, "");
  if (rest.trim()) parts.push({ type: "text", text: rest });
  return parts;
}

export function shareTextImages(value: string): string[] {
  return Array.from(value.matchAll(IMAGE), (m) => m[2]);
}

/** The words only, for cards and previews. */
export function plainShareText(value: string): string {
  return value.replace(IMAGE, "").replace(/(\r?\n){3,}/g, "\n\n").trim();
}

/** Swaps each picture for a short label such as [Image 1]. Adds new pictures to `urls`. */
export function toEditableText(value: string, urls: string[]): string {
  return value.replace(IMAGE, (_all, _caption, url: string) => {
    if (!urls.includes(url)) urls.push(url);
    return `[Image ${urls.indexOf(url) + 1}]`;
  });
}

export function fromEditableText(text: string, urls: readonly string[]): string {
  return text.replace(/\[Image (\d+)\]/g, (label, n) => {
    const url = urls[Number(n) - 1];
    return url ? `![](${url})` : label;
  });
}
