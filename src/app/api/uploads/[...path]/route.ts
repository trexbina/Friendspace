import { NextRequest, NextResponse } from "next/server";
import { serveLocalFile } from "@/lib/local-files";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!segments || segments.length === 0) {
    return new NextResponse("Not found", { status: 404 });
  }
  return serveLocalFile(req, segments, "public, max-age=3600");
}
