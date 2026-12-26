import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { emitMessage, emitReadReceipt } from "@/lib/realtime";
import { isChatImage } from "@/lib/chat-files";
import { getStoredFileSize, isStoredUpload, resolveAvatarUrl } from "@/lib/uploads";

const QUOTE = {
  id: true,
  senderId: true,
  messageText: true,
  imagePath: true,
  fileName: true,
} as const;

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const withUserId = Number(req.nextUrl.searchParams.get("with"));
  if (!Number.isInteger(withUserId) || withUserId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid user ID" }, { status: 400 });
  }

  try {
    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: auth.user.id, receiverId: withUserId },
          { senderId: withUserId, receiverId: auth.user.id },
        ],
      },
      include: { replyTo: { select: QUOTE } },
      // The newest 200, shown oldest first.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
    });
    messages.reverse();

    const unreadIds = messages
      .filter((m) => m.receiverId === auth.user.id && !m.isRead)
      .map((m) => m.id);

    if (unreadIds.length > 0) {
      await prisma.message.updateMany({
        where: { id: { in: unreadIds } },
        data: { isRead: true },
      });
      emitReadReceipt(withUserId, {
        withUserId: auth.user.id,
        messageIds: unreadIds,
      });
    }

    return NextResponse.json({
      success: true,
      messages: messages.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        receiverId: m.receiverId,
        messageText: m.messageText,
        imagePath: m.imagePath,
        filePath: m.filePath,
        fileName: m.fileName,
        fileSize: m.fileSize,
        replyTo: m.replyTo,
        isRead: unreadIds.includes(m.id) ? true : m.isRead,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Get messages error:", err);
    return NextResponse.json({ success: false, error: "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const receiverId = Number(body.receiverId);
    const messageText =
      typeof body.messageText === "string" ? body.messageText.trim() : "";
    const stored = isStoredUpload(body.attachmentPath, "chat") ? body.attachmentPath : null;
    const imagePath = stored && isChatImage(stored) ? stored : null;
    const filePath = stored && !imagePath ? stored : null;

    if (!Number.isInteger(receiverId) || receiverId <= 0 || receiverId === auth.user.id) {
      return NextResponse.json({ success: false, error: "Invalid receiver" }, { status: 400 });
    }
    if (!messageText && !stored) {
      return NextResponse.json(
        { success: false, error: "Message text or a file is required." },
        { status: 400 }
      );
    }

    const receiver = await prisma.user.findUnique({
      where: { id: receiverId },
      select: { id: true },
    });
    if (!receiver) {
      return NextResponse.json({ success: false, error: "Recipient not found" }, { status: 404 });
    }

    const file = filePath && {
      filePath,
      fileName: String(body.fileName || "File").trim().slice(0, 200),
      fileSize: await getStoredFileSize(filePath),
    };

    // Only a message from this same chat can be quoted.
    const replyToId = Number(body.replyToId);
    const replyTo =
      Number.isInteger(replyToId) && replyToId > 0
        ? await prisma.message.findFirst({
            where: {
              id: replyToId,
              OR: [
                { senderId: auth.user.id, receiverId },
                { senderId: receiverId, receiverId: auth.user.id },
              ],
            },
            select: QUOTE,
          })
        : null;

    const created = await prisma.message.create({
      data: {
        senderId: auth.user.id,
        receiverId,
        messageText,
        imagePath,
        ...file,
        replyToId: replyTo?.id,
        isRead: false,
      },
    });

    const payload = {
      id: created.id,
      senderId: created.senderId,
      receiverId: created.receiverId,
      messageText: created.messageText,
      imagePath: created.imagePath,
      filePath: created.filePath,
      fileName: created.fileName,
      fileSize: created.fileSize,
      replyTo,
      isRead: created.isRead,
      createdAt: created.createdAt.toISOString(),
      senderName: auth.user.fullName,
      senderAvatar: resolveAvatarUrl(auth.user.profilePic),
    };

    emitMessage(receiverId, payload);
    emitMessage(auth.user.id, payload);

    return NextResponse.json({ success: true, message: payload });
  } catch (err) {
    console.error("Send message error:", err);
    return NextResponse.json({ success: false, error: "Failed to send message" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const withUserId = Number(req.nextUrl.searchParams.get("with"));
  if (!Number.isInteger(withUserId) || withUserId <= 0) {
    return NextResponse.json({ success: false, error: "Invalid user ID" }, { status: 400 });
  }

  try {
    const result = await prisma.message.deleteMany({
      where: {
        OR: [
          { senderId: auth.user.id, receiverId: withUserId },
          { senderId: withUserId, receiverId: auth.user.id },
        ],
      },
    });
    return NextResponse.json({ success: true, deleted: result.count });
  } catch (err) {
    console.error("Delete conversation error:", err);
    return NextResponse.json({ success: false, error: "Failed to delete conversation" }, { status: 500 });
  }
}
