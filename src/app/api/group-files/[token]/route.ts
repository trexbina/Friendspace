import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { readFileToken } from "@/lib/group-files";
import { getGroup } from "@/lib/groups-server";
import { serveLocalFile } from "@/lib/local-files";

export const runtime = "nodejs";
// Long videos are sent through this route.
export const maxDuration = 300;

/** The browser may keep a copy, but has to ask again every time, so leaving a group works at once. */
const CACHE = "private, no-cache";
const PASS_ON = ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"];

/** Sends a file of a private group to people who can see inside it. */
export async function GET(req: NextRequest, context: { params: Promise<{ token: string }> }) {
  const file = readFileToken((await context.params).token);
  const group = file && (await getGroup(file.groupId, await getSessionUser()));
  if (!file || !group?.canRead) {
    return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  if (file.url.startsWith("/api/uploads/")) {
    return serveLocalFile(req, file.url.slice("/api/uploads/".length).split("/"), CACHE);
  }

  // Unpacked, so lengths and ranges stay right.
  const headers = new Headers({ "Accept-Encoding": "identity" });
  for (const name of ["range", "if-none-match", "if-range"]) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  const stored = await fetch(file.url, { headers, cache: "no-store", signal: req.signal }).catch(
    () => null
  );
  if (!stored || (!stored.ok && stored.status !== 304 && stored.status !== 416)) {
    return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const out = new Headers({ "Cache-Control": CACHE, "X-Content-Type-Options": "nosniff" });
  for (const name of PASS_ON) {
    const value = stored.headers.get(name);
    if (value) out.set(name, value);
  }
  return new NextResponse(stored.body, { status: stored.status, headers: out });
}
