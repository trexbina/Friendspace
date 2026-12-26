import { EventEmitter } from "events";

export interface RealtimeNotificationEvent {
  id: number;
  type: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  referenceId: number | null;
  actor: {
    id: number;
    name: string;
    profilePic: string;
  };
  target: string;
}

/** The message that a reply answers. */
export interface QuotedMessage {
  id: number;
  senderId: number;
  messageText: string;
  imagePath: string | null;
  fileName: string | null;
}

export interface RealtimeMessageEvent {
  id: number;
  senderId: number;
  receiverId: number;
  messageText: string;
  imagePath: string | null;
  filePath: string | null;
  fileName: string | null;
  fileSize: number | null;
  replyTo: QuotedMessage | null;
  isRead: boolean;
  createdAt: string;
  senderName: string;
  senderAvatar: string;
}

export interface RealtimeReadReceiptEvent {
  withUserId: number;
  messageIds: number[];
}

const globalForBus = globalThis as unknown as {
  __friendspaceBus: EventEmitter | undefined;
};

export const realtimeBus = globalForBus.__friendspaceBus ?? new EventEmitter();
realtimeBus.setMaxListeners(200);

if (process.env.NODE_ENV !== "production") {
  globalForBus.__friendspaceBus = realtimeBus;
}

export function emitNotification(userId: number, payload: RealtimeNotificationEvent) {
  realtimeBus.emit(`notification:${userId}`, payload);
}

export function emitMessage(userId: number, payload: RealtimeMessageEvent) {
  realtimeBus.emit(`message:${userId}`, payload);
}

export function emitReadReceipt(userId: number, payload: RealtimeReadReceiptEvent) {
  realtimeBus.emit(`read_receipt:${userId}`, payload);
}
