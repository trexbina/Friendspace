import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { SHARE_SPACE_MAX_BYTES } from "@/lib/sharespace";
import { contentGroupSelect } from "@/lib/groups-server";
import { canViewShareSpace, getShareSpaceByIdForViewer } from "@/lib/sharespace-server";
import {
  SHARE_SPACE_MIME_TYPES,
  classifyShareAttachmentKind,
  deleteUploadedFile,
  readUploads,
  saveUploadedFile,
} from "@/lib/uploads";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const shareId = Number(id);
  if (!Number.isInteger(shareId) || shareId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid Share Space ID" }, { status: 400 });
  }

  const share = await prisma.shareSpace.findUnique({
    where: { id: shareId },
    select: {
      id: true,
      userId: true,
      totalBytes: true,
      visibility: true,
      group: contentGroupSelect(auth.user.id),
    },
  });
  if (!share || !(await canViewShareSpace(share, auth.user))) {
    return NextResponse.json({ success: false, error: "Share Space not found" }, { status: 404 });
  }
  if (share.userId !== auth.user.id && auth.user.role !== "admin") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const createdFiles: string[] = [];
  try {
    const formData = await req.formData();
    const files = await readUploads(formData, "files", auth.user.id);
    if (files.length === 0) {
      return NextResponse.json({ success: false, error: "No files provided." }, { status: 400 });
    }

    const incomingBytes = files.reduce((sum, f) => sum + f.size, 0);
    if (share.totalBytes + incomingBytes > SHARE_SPACE_MAX_BYTES) {
      const remainingMb = Math.max(
        0,
        (SHARE_SPACE_MAX_BYTES - share.totalBytes) / (1024 * 1024)
      ).toFixed(2);
      return NextResponse.json(
        {
          success: false,
          error: `Exceeds the 100 MB thread limit (${remainingMb} MB remaining).`,
        },
        { status: 413 }
      );
    }

    const newRows: Array<{
      kind: string;
      filePath: string;
      originalName: string;
      mimeType: string;
      fileSize: number;
    }> = [];

    for (const file of files) {
      const saved = await saveUploadedFile(
        file,
        `sharespace/${share.userId}/files`,
        SHARE_SPACE_MIME_TYPES,
        SHARE_SPACE_MAX_BYTES,
        "attach"
      );
      createdFiles.push(saved.url);
      newRows.push({
        kind: classifyShareAttachmentKind(saved.mimeType, file.name),
        filePath: saved.url,
        originalName: (file.name || saved.filename).slice(0, 200),
        mimeType: saved.mimeType,
        fileSize: file.size,
      });
    }

    await prisma.shareSpace.update({
      where: { id: shareId },
      data: {
        totalBytes: share.totalBytes + incomingBytes,
        attachments: { create: newRows },
      },
    });

    const item = await getShareSpaceByIdForViewer(shareId, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ success: true, item });
  } catch (err) {
    await Promise.all(createdFiles.map((u) => deleteUploadedFile(u)));
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const shareId = Number(id);
  const attachmentId = Number(req.nextUrl.searchParams.get("attachmentId"));

  if (!Number.isInteger(shareId) || !Number.isInteger(attachmentId)) {
    return NextResponse.json({ success: false, error: "Invalid ID" }, { status: 400 });
  }

  try {
    const attachment = await prisma.shareSpaceAttachment.findUnique({
      where: { id: attachmentId },
      include: {
        shareSpace: {
          select: {
            id: true,
            userId: true,
            totalBytes: true,
            visibility: true,
            group: contentGroupSelect(auth.user.id),
          },
        },
      },
    });
    if (
      !attachment ||
      attachment.shareSpaceId !== shareId ||
      !(await canViewShareSpace(attachment.shareSpace, auth.user))
    ) {
      return NextResponse.json({ success: false, error: "Attachment not found" }, { status: 404 });
    }
    if (attachment.shareSpace.userId !== auth.user.id && auth.user.role !== "admin") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    await prisma.$transaction([
      prisma.shareSpaceAttachment.delete({ where: { id: attachmentId } }),
      prisma.shareSpace.update({
        where: { id: shareId },
        data: {
          totalBytes: Math.max(0, attachment.shareSpace.totalBytes - attachment.fileSize),
        },
      }),
    ]);

    await deleteUploadedFile(attachment.filePath);

    const item = await getShareSpaceByIdForViewer(shareId, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ success: true, item });
  } catch (err) {
    console.error("Delete attachment error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to remove attachment" },
      { status: 500 }
    );
  }
}
