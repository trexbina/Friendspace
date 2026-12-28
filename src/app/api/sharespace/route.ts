import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import {
  DEFAULT_SHARE_DESIGN,
  EMPTY_INFOBOX,
  SHARE_SPACE_CATEGORIES,
  SHARE_SPACE_MAX_BYTES,
  sanitizeInfobox,
  sanitizeShareDesign,
  sanitizeShareSections,
  sanitizeVisibility,
} from "@/lib/sharespace";
import { unlockFiles } from "@/lib/group-files";
import { contentGroupSelect, getGroup, postingGroup, readableGroups } from "@/lib/groups-server";
import { serializeShareSpace } from "@/lib/sharespace-server";
import {
  IMAGE_MIME_TYPES,
  SHARE_SPACE_MIME_TYPES,
  classifyShareAttachmentKind,
  deleteUploadedFile,
  readUpload,
  readUploads,
  saveUploadedFile,
} from "@/lib/uploads";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const viewer = await getSessionUser();
  const filter = req.nextUrl.searchParams.get("filter") || "all";
  const sort = req.nextUrl.searchParams.get("sort") || "top";
  const category = req.nextUrl.searchParams.get("category") || "All";
  const q = (req.nextUrl.searchParams.get("q") || "").trim();

  try {
    const groupId = req.nextUrl.searchParams.get("group");
    if (groupId !== null) {
      const group = await getGroup(Number(groupId) || 0, viewer);
      if (!group?.canRead) {
        return NextResponse.json({ success: false, error: "Group not found." }, { status: 404 });
      }
    }

    let friendIds: number[] = [];
    if (viewer) {
      const links = await prisma.friendship.findMany({
        where: { OR: [{ user1Id: viewer.id }, { user2Id: viewer.id }] },
        select: { user1Id: true, user2Id: true },
      });
      friendIds = links.map((l) =>
        l.user1Id === viewer.id ? l.user2Id : l.user1Id
      );
    }

    let visibilityFilter: Record<string, unknown>;
    if (!viewer || filter === "public") {
      visibilityFilter = { visibility: "public" };
    } else if (filter === "friends") {
      visibilityFilter = {
        visibility: "friends",
        userId: { in: [viewer.id, ...friendIds] },
      };
    } else if (filter === "mine") {
      visibilityFilter = { userId: viewer.id };
    } else {
      visibilityFilter = {
        OR: [
          { visibility: "public" },
          { userId: viewer.id },
          ...(friendIds.length > 0
            ? [{ visibility: "friends", userId: { in: friendIds } }]
            : []),
        ],
      };
    }

    // Pages in groups are not in the main list. Your own and searches reach into your groups.
    const scope: Prisma.ShareSpaceWhereInput =
      groupId !== null
        ? { groupId: Number(groupId) }
        : {
            OR: [
              { groupId: null, ...visibilityFilter },
              ...(viewer && filter === "mine"
                ? [{ userId: viewer.id, group: readableGroups(viewer.id) }]
                : viewer && filter === "all" && q
                ? [{ group: readableGroups(viewer.id) }]
                : []),
            ],
          };

    const where = {
      AND: [
        scope,
        ...(category !== "All" ? [{ category }] : []),
        ...(q
          ? [
              {
                OR: [
                  { title: { contains: q, mode: "insensitive" as const } },
                  { tagline: { contains: q, mode: "insensitive" as const } },
                  { description: { contains: q, mode: "insensitive" as const } },
                ],
              },
            ]
          : []),
      ],
    };

    const rows = await prisma.shareSpace.findMany({
      where,
      orderBy:
        sort === "top"
          ? [{ upvotes: { _count: "desc" } }, { createdAt: "desc" }]
          : [{ createdAt: "desc" }],
      take: 60,
      include: {
        user: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
        attachments: {
          orderBy: { id: "asc" },
        },
        upvotes: viewer
          ? {
              where: { userId: viewer.id },
              select: { id: true },
            }
          : false,
        group: contentGroupSelect(viewer?.id ?? null),
        _count: {
          select: {
            upvotes: true,
            comments: true,
          },
        },
      },
    });

    const items = rows.map((row) =>
      serializeShareSpace(
        {
          ...row,
          upvotes: Array.isArray(row.upvotes) ? row.upvotes : [],
        },
        viewer?.id ?? null
      )
    );

    return NextResponse.json({ success: true, items });
  } catch (err) {
    console.error("ShareSpace GET error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load Share Spaces" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const createdFiles: string[] = [];

  try {
    const formData = await req.formData();
    const titleRaw = formData.get("title");
    const taglineRaw = formData.get("tagline");
    const categoryRaw = formData.get("category");
    const descriptionRaw = formData.get("description");
    const visibilityRaw = formData.get("visibility");
    const allowCommentsRaw = formData.get("allowComments");
    const allowDownloadsRaw = formData.get("allowDownloads");
    const showAuthorRaw = formData.get("showAuthor");
    const designRaw = formData.get("design");
    const sectionsRaw = formData.get("sections");

    // Whether this user may post in the group is checked below, before anything is saved.
    const unlock = (text: string) => unlockFiles(text, Number(formData.get("groupId")) || null);

    const title = typeof titleRaw === "string" ? titleRaw.trim() : "";
    const tagline = typeof taglineRaw === "string" ? taglineRaw.trim().slice(0, 160) : "";
    const category =
      typeof categoryRaw === "string" &&
      (SHARE_SPACE_CATEGORIES as readonly string[]).includes(categoryRaw)
        ? categoryRaw
        : "Idea";
    const description =
      typeof descriptionRaw === "string" ? unlock(descriptionRaw.trim()) : "";

    if (!title || title.length > 140) {
      return NextResponse.json(
        { success: false, error: "Title is required (max 140 characters)." },
        { status: 400 }
      );
    }
    if (!description) {
      return NextResponse.json(
        { success: false, error: "Please write an idea description." },
        { status: 400 }
      );
    }

    let parsedDesign = DEFAULT_SHARE_DESIGN;
    if (typeof designRaw === "string" && designRaw.trim()) {
      try {
        parsedDesign = sanitizeShareDesign(JSON.parse(designRaw));
      } catch {
        parsedDesign = DEFAULT_SHARE_DESIGN;
      }
    }

    let parsedSections: ReturnType<typeof sanitizeShareSections> = [];
    if (typeof sectionsRaw === "string" && sectionsRaw.trim()) {
      try {
        parsedSections = sanitizeShareSections(JSON.parse(unlock(sectionsRaw)));
      } catch {
        parsedSections = [];
      }
    }

    let infobox = EMPTY_INFOBOX;
    const infoboxRaw = formData.get("infobox");
    if (typeof infoboxRaw === "string") {
      try {
        infobox = sanitizeInfobox(JSON.parse(unlock(infoboxRaw)));
      } catch {
        // ignore malformed infobox json
      }
    }

    const target = await postingGroup(formData.get("groupId"), auth.user.id, "hasSpaces");
    if ("error" in target) {
      return NextResponse.json({ success: false, error: target.error }, { status: 403 });
    }
    const visibility = target.groupId === null ? sanitizeVisibility(visibilityRaw) : "group";
    const allowComments = allowCommentsRaw !== "false";
    const allowDownloads = allowDownloadsRaw !== "false";
    const showAuthor = showAuthorRaw !== "false";

    const emblemFile = await readUpload(formData, "emblemImage", auth.user.id);
    const bannerFile = await readUpload(formData, "bannerImage", auth.user.id);
    const attachmentFiles = await readUploads(formData, "files", auth.user.id);

    // Enforce strict 100 MB total thread size limit (attachments + custom design media)
    const totalUploadBytes =
      attachmentFiles.reduce((acc, f) => acc + f.size, 0) +
      (emblemFile?.size || 0) +
      (bannerFile?.size || 0);

    if (totalUploadBytes > SHARE_SPACE_MAX_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "Total thread files exceed the 100 MB limit.",
        },
        { status: 413 }
      );
    }

    let emblemUrl: string | null = null;
    let bannerUrl: string | null = null;

    if (emblemFile) {
      const saved = await saveUploadedFile(
        emblemFile,
        `sharespace/${auth.user.id}/design`,
        IMAGE_MIME_TYPES,
        10 * 1024 * 1024,
        "emblem"
      );
      emblemUrl = saved.url;
      createdFiles.push(saved.url);
    }

    if (bannerFile) {
      const saved = await saveUploadedFile(
        bannerFile,
        `sharespace/${auth.user.id}/design`,
        IMAGE_MIME_TYPES,
        15 * 1024 * 1024,
        "banner"
      );
      bannerUrl = saved.url;
      createdFiles.push(saved.url);
    }

    const savedAttachments: Array<{
      kind: string;
      filePath: string;
      originalName: string;
      mimeType: string;
      fileSize: number;
    }> = [];

    let attachmentsBytes = 0;
    for (const file of attachmentFiles) {
      const saved = await saveUploadedFile(
        file,
        `sharespace/${auth.user.id}/files`,
        SHARE_SPACE_MIME_TYPES,
        SHARE_SPACE_MAX_BYTES,
        "attach"
      );
      createdFiles.push(saved.url);
      attachmentsBytes += file.size;
      savedAttachments.push({
        kind: classifyShareAttachmentKind(saved.mimeType, file.name),
        filePath: saved.url,
        originalName: (file.name || saved.filename).slice(0, 200),
        mimeType: saved.mimeType,
        fileSize: file.size,
      });
    }

    const created = await prisma.shareSpace.create({
      data: {
        userId: auth.user.id,
        groupId: target.groupId,
        title,
        tagline: tagline || null,
        category,
        description,
        sections: parsedSections as unknown as object[],
        infobox: infobox as unknown as object,
        emblemImage: emblemUrl,
        bannerImage: bannerUrl,
        design: parsedDesign as unknown as object,
        visibility,
        allowComments,
        allowDownloads,
        showAuthor,
        totalBytes: attachmentsBytes + (emblemFile?.size || 0) + (bannerFile?.size || 0),
        attachments: {
          create: savedAttachments,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            profilePic: true,
          },
        },
        attachments: {
          orderBy: { id: "asc" },
        },
        group: contentGroupSelect(auth.user.id),
        _count: {
          select: {
            upvotes: true,
            comments: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      item: serializeShareSpace({ ...created, upvotes: [] }, auth.user.id),
    });
  } catch (err) {
    await Promise.all(createdFiles.map((u) => deleteUploadedFile(u)));
    const message = err instanceof Error ? err.message : "Failed to create Share Space.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
