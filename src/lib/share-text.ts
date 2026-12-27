/**
 * Share Space text can hold pictures, stored as ![caption](url), and linked
 * words, stored as [word](target). Only files this app stored count as
 * pictures. Anything else stays plain text.
 */
const IMAGE =
  /!\[([^\]\n]*)\]\(((?:\/api\/uploads\/|https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/uploads\/)[^\s()"<>]+)\)/g;

/** A target is a section (#id), a page in this app, or a web address. */
const TARGET = String.raw`#[\w-]{1,48}|\/(?:sharespace|threads)\/\d{1,9}|https?:\/\/[^\s()<>"]+`;
const LINK = new RegExp(String.raw`(!?)\[([^[\]|\n]{1,200})\]\((${TARGET})\)`, "g");
const ONLY_TARGET = new RegExp(`^(?:${TARGET})$`);

export function isShareImageUrl(url: unknown): url is string {
  return typeof url === "string" && `![](${url})`.replace(IMAGE, "") === "" && !url.includes("..");
}

/** Turns what someone typed or pasted into a link target, or null when it cannot be one. */
export function shareLinkTarget(raw: string, origin = ""): string | null {
  let target = raw.trim();
  if (/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(target)) target = `https://${target}`;
  target = target.replace(/\(/g, "%28").replace(/\)/g, "%29");
  if (origin && target.startsWith(`${origin}/`)) {
    const page = target.slice(origin.length).match(/^\/(?:sharespace|threads)\/\d{1,9}(?=$|[/?#])/);
    if (page) return page[0];
  }
  if (!ONLY_TARGET.test(target)) return null;
  if (target.startsWith("http")) {
    try {
      new URL(target);
    } catch {
      return null;
    }
  }
  return target;
}

export type ShareTextPiece = string | { word: string; target: string };

/** Splits text without pictures into plain words and linked words. */
export function parseShareLinks(text: string): ShareTextPiece[] {
  const pieces: ShareTextPiece[] = [];
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    // "![...]" is a picture from somewhere else, which stays as typed.
    if (m[1]) continue;
    if (m.index > at) pieces.push(text.slice(at, m.index));
    pieces.push({ word: m[2], target: m[3] });
    at = m.index + m[0].length;
  }
  if (at < text.length) pieces.push(text.slice(at));
  return pieces;
}

export function shareTextLinks(value: string): string[] {
  return Array.from(value.matchAll(LINK), (m) => (m[1] ? "" : m[3])).filter(Boolean);
}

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
  return value
    .replace(IMAGE, "")
    .replace(LINK, (all, picture, word) => (picture ? all : word))
    .replace(/(\r?\n){3,}/g, "\n\n").trim();
}

const numberIn = (list: string[], value: string) => {
  if (!list.includes(value)) list.push(value);
  return list.indexOf(value) + 1;
};

/**
 * Swaps each picture for a short label such as [Image 1], and each linked word
 * for one such as [word|Link 1]. Adds new ones to `urls` and `links`.
 */
export function toEditableText(value: string, urls: string[], links: string[]): string {
  return value
    .replace(IMAGE, (_all, _caption, url: string) => `[Image ${numberIn(urls, url)}]`)
    .replace(LINK, (all, picture, word, target: string) =>
      picture ? all : `[${word}|Link ${numberIn(links, target)}]`
    );
}

export function fromEditableText(
  text: string,
  urls: readonly string[],
  links: readonly string[]
): string {
  return text
    .replace(/\[Image (\d+)\]/g, (label, n) => {
      const url = urls[Number(n) - 1];
      return url ? `![](${url})` : label;
    })
    .replace(/\[([^[\]|\n]+)\|Link (\d+)\]/g, (label, word, n) => {
      const target = links[Number(n) - 1];
      return target ? `[${word}](${target})` : label;
    });
}
