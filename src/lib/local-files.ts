import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { UPLOADS_ROOT, getMimeTypeForPath } from "@/lib/uploads";

/** Sends a file from the uploads folder, used when there is no Vercel Blob store. */
export async function serveLocalFile(
  req: NextRequest,
  segments: string[],
  cacheControl: string
): Promise<NextResponse> {
  const safePath = segments
    .filter((s) => s && s !== "." && s !== "..")
    .join(path.sep);
  const resolved = path.resolve(UPLOADS_ROOT, safePath);

  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  let stat;
  try {
    stat = await fsp.stat(resolved);
    if (!stat.isFile()) {
      return new NextResponse("Not found", { status: 404 });
    }
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }

  const mimeType = getMimeTypeForPath(resolved);
  const fileSize = stat.size;
  const range = req.headers.get("range");

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (start >= 0 && start <= end && end < fileSize) {
        const chunkSize = end - start + 1;
        const stream = fs.createReadStream(resolved, { start, end });
        const readable = new ReadableStream({
          start(controller) {
            stream.on("data", (chunk) => controller.enqueue(chunk));
            stream.on("end", () => controller.close());
            stream.on("error", (err) => controller.error(err));
          },
          cancel() {
            stream.destroy();
          },
        });
        return new NextResponse(readable, {
          status: 206,
          headers: {
            "Content-Type": mimeType,
            "Content-Length": String(chunkSize),
            "Content-Range": `bytes ${start}-${end}/${fileSize}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": cacheControl,
          },
        });
      }
    }
  }

  const buffer = await fsp.readFile(resolved);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(fileSize),
      "Accept-Ranges": "bytes",
      "Cache-Control": cacheControl,
    },
  });
}
