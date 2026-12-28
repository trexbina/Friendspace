import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import {
  SHARE_SPACE_CATEGORIES,
  SHARE_SPACE_MAX_BYTES,
  sanitizeInfobox,
  sanitizeShareDesign,
  sanitizeShareSections,
  sanitizeVisibility,
} from "@/lib/sharespace";
import { unlockFiles } from "@/lib/group-files";
import { contentGroupSelect, toContentGroup } from "@/lib/groups-server";
import {
  canViewShareSpace,
  getShareSpaceByIdForViewer,
  shareSpaceFiles,
  shareSpaceTextImages,
} from "@/lib/sharespace-server";
import {
  IMAGE_MIME_TYPES,
  deleteUploadedFile,
  getStoredFileSize,
  readUpload,
  saveUploadedFile,
} from "@/lib/uploads";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const shareId = Number(id);
  if (!Number.isInteger(shareId) || shareId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid Share Space ID" }, { status: 400 });
  }

  const viewer = await getSessionUser();
  const item = await getShareSpaceByIdForViewer(
    shareId,
    viewer ? { id: viewer.id, role: viewer.role } : null
  );

  if (!item) {
    return NextResponse.json(
      { success: false, error: "Share Space not found or access denied" },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, item });
}

export async function PATCH(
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

  const existing = await prisma.shareSpace.findUnique({
    where: { id: shareId },
    select: {
      id: true,
      userId: true,
      title: true,
      tagline: true,
      category: true,
      description: true,
      sections: true,
      infobox: true,
      emblemImage: true,
      bannerImage: true,
      design: true,
      visibility: true,
      allowComments: true,
      allowDownloads: true,
      showAuthor: true,
      totalBytes: true,
      group: contentGroupSelect(auth.user.id),
    },
  });

  if (!existing || !(await canViewShareSpace(existing, auth.user))) {
    return NextResponse.json({ success: false, error: "Share Space not found" }, { status: 404 });
  }
  if (existing.userId !== auth.user.id && auth.user.role !== "admin") {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const unlock = (text: string) => unlockFiles(text, existing.group?.id ?? null);
  const uploadedNow: string[] = [];
  const toDeleteAfter: string[] = [];

  try {
    const contentType = req.headers.get("content-type") || "";
    const updateData: Record<string, unknown> = {};
    let nextTotalBytes = existing.totalBytes;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const titleRaw = formData.get("title");
      const taglineRaw = formData.get("tagline");
      const categoryRaw = formData.get("category");
      const descRaw = formData.get("description");
      const visibilityRaw = formData.get("visibility");
      const allowCommentsRaw = formData.get("allowComments");
      const allowDownloadsRaw = formData.get("allowDownloads");
      const showAuthorRaw = formData.get("showAuthor");
      const designRaw = formData.get("design");
      const sectionsRaw = formData.get("sections");
      const removeEmblem = formData.get("removeEmblem") === "true";
      const removeBanner = formData.get("removeBanner") === "true";

      if (typeof titleRaw === "string" && titleRaw.trim()) {
        updateData.title = titleRaw.trim().slice(0, 140);
      }
      if (typeof taglineRaw === "string") {
        updateData.tagline = taglineRaw.trim().slice(0, 160) || null;
      }
      if (
        typeof categoryRaw === "string" &&
        (SHARE_SPACE_CATEGORIES as readonly string[]).includes(categoryRaw)
      ) {
        updateData.category = categoryRaw;
      }
      if (typeof descRaw === "string" && descRaw.trim()) {
        updateData.description = unlock(descRaw.trim());
      }
      if (typeof visibilityRaw === "string" && !existing.group) {
        updateData.visibility = sanitizeVisibility(visibilityRaw);
      }
      if (allowCommentsRaw !== null) {
        updateData.allowComments = allowCommentsRaw === "true";
      }
      if (allowDownloadsRaw !== null) {
        updateData.allowDownloads = allowDownloadsRaw === "true";
      }
      if (showAuthorRaw !== null) {
        updateData.showAuthor = showAuthorRaw === "true";
      }
      if (typeof designRaw === "string" && designRaw.trim()) {
        try {
          updateData.design = sanitizeShareDesign(JSON.parse(designRaw)) as unknown as object;
        } catch {
          // ignore malformed design json
        }
      }
      if (typeof sectionsRaw === "string") {
        try {
          updateData.sections = sanitizeShareSections(JSON.parse(unlock(sectionsRaw))) as unknown as object[];
        } catch {
          // ignore malformed sections json
        }
      }
      const infoboxRaw = formData.get("infobox");
      if (typeof infoboxRaw === "string") {
        try {
          updateData.infobox = sanitizeInfobox(JSON.parse(unlock(infoboxRaw))) as unknown as object;
        } catch {
          // ignore malformed infobox json
        }
      }

      const emblemFile = await readUpload(formData, "emblemImage", auth.user.id);
      const bannerFile = await readUpload(formData, "bannerImage", auth.user.id);

      if (removeEmblem && existing.emblemImage) {
        const oldSize = await getStoredFileSize(existing.emblemImage);
        nextTotalBytes = Math.max(0, nextTotalBytes - oldSize);
        toDeleteAfter.push(existing.emblemImage);
        updateData.emblemImage = null;
      }
      if (removeBanner && existing.bannerImage) {
        const oldSize = await getStoredFileSize(existing.bannerImage);
        nextTotalBytes = Math.max(0, nextTotalBytes - oldSize);
        toDeleteAfter.push(existing.bannerImage);
        updateData.bannerImage = null;
      }

      if (emblemFile) {
        const oldSize =
          !removeEmblem && existing.emblemImage
            ? await getStoredFileSize(existing.emblemImage)
            : 0;
        const candidateBytes = nextTotalBytes - oldSize + emblemFile.size;
        if (candidateBytes > SHARE_SPACE_MAX_BYTES) {
          return NextResponse.json(
            { success: false, error: "Adding this icon exceeds the 100 MB thread limit." },
            { status: 413 }
          );
        }
        const saved = await saveUploadedFile(
          emblemFile,
          `sharespace/${existing.userId}/design`,
          IMAGE_MIME_TYPES,
          10 * 1024 * 1024,
          "emblem"
        );
        uploadedNow.push(saved.url);
        if (existing.emblemImage && !removeEmblem) {
          toDeleteAfter.push(existing.emblemImage);
        }
        nextTotalBytes = candidateBytes;
        updateData.emblemImage = saved.url;
      }

      if (bannerFile) {
        const oldSize =
          !removeBanner && existing.bannerImage
            ? await getStoredFileSize(existing.bannerImage)
            : 0;
        const candidateBytes = nextTotalBytes - oldSize + bannerFile.size;
        if (candidateBytes > SHARE_SPACE_MAX_BYTES) {
          return NextResponse.json(
            { success: false, error: "Adding this banner exceeds the 100 MB thread limit." },
            { status: 413 }
          );
        }
        const saved = await saveUploadedFile(
          bannerFile,
          `sharespace/${existing.userId}/design`,
          IMAGE_MIME_TYPES,
          15 * 1024 * 1024,
          "banner"
        );
        uploadedNow.push(saved.url);
        if (existing.bannerImage && !removeBanner) {
          toDeleteAfter.push(existing.bannerImage);
        }
        nextTotalBytes = candidateBytes;
        updateData.bannerImage = saved.url;
      }

      updateData.totalBytes = nextTotalBytes;
    } else {
      const body = JSON.parse(unlock(await req.text()));
      if (typeof body.title === "string" && body.title.trim()) {
        updateData.title = body.title.trim().slice(0, 140);
      }
      if (typeof body.tagline === "string") {
        updateData.tagline = body.tagline.trim().slice(0, 160) || null;
      }
      if (
        typeof body.category === "string" &&
        (SHARE_SPACE_CATEGORIES as readonly string[]).includes(body.category)
      ) {
        updateData.category = body.category;
      }
      if (typeof body.description === "string" && body.description.trim()) {
        updateData.description = body.description.trim();
      }
      if (typeof body.visibility === "string" && !existing.group) {
        updateData.visibility = sanitizeVisibility(body.visibility);
      }
      if (typeof body.allowComments === "boolean") {
        updateData.allowComments = body.allowComments;
      }
      if (typeof body.allowDownloads === "boolean") {
        updateData.allowDownloads = body.allowDownloads;
      }
      if (typeof body.showAuthor === "boolean") {
        updateData.showAuthor = body.showAuthor;
      }
      if (body.design && typeof body.design === "object") {
        updateData.design = sanitizeShareDesign(body.design) as unknown as object;
      }
      if (Array.isArray(body.sections)) {
        updateData.sections = sanitizeShareSections(body.sections) as unknown as object[];
      }
      if (body.infobox && typeof body.infobox === "object") {
        updateData.infobox = sanitizeInfobox(body.infobox) as unknown as object;
      }
    }

    const after = await prisma.shareSpace.update({
      where: { id: shareId },
      data: updateData,
    });
    const kept = new Set(shareSpaceTextImages(after));
    toDeleteAfter.push(...shareSpaceTextImages(existing).filter((url) => !kept.has(url)));

    await Promise.all(toDeleteAfter.map((u) => deleteUploadedFile(u)));

    const updated = await getShareSpaceByIdForViewer(shareId, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ success: true, item: updated });
  } catch (err) {
    await Promise.all(uploadedNow.map((u) => deleteUploadedFile(u)));
    const message = err instanceof Error ? err.message : "Failed to update Share Space";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const shareId = Number(id);
  if (!Number.isInteger(shareId) || shareId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid Share Space ID" }, { status: 400 });
  }

  try {
    const share = await prisma.shareSpace.findUnique({
      where: { id: shareId },
      include: {
        attachments: { select: { filePath: true } },
        group: contentGroupSelect(auth.user.id),
      },
    });
    if (!share || !(await canViewShareSpace(share, auth.user))) {
      return NextResponse.json({ success: false, error: "Share Space not found" }, { status: 404 });
    }
    if (
      share.userId !== auth.user.id &&
      !toContentGroup(share.group)?.can.includes("moderate") &&
      auth.user.role !== "admin"
    ) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    await prisma.shareSpace.delete({ where: { id: shareId } });
    await Promise.all(shareSpaceFiles(share).map((u) => deleteUploadedFile(u)));

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete ShareSpace error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to delete Share Space" },
      { status: 500 }
    );
  }
}
