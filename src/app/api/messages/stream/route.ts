import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  RealtimeMessageEvent,
  RealtimeReadReceiptEvent,
  realtimeBus,
} from "@/lib/realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // Vercel runs many separate instances, so these in-memory events would rarely
  // arrive. 204 tells EventSource to stop; the pages poll instead.
  if (process.env.VERCEL) return new Response(null, { status: 204 });

  const user = await getSessionUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const msgEvent = `message:${user.id}`;
      const readEvent = `read_receipt:${user.id}`;

      const onMessage = (payload: RealtimeMessageEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`event: message\ndata: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // closed
        }
      };

      const onReadReceipt = (payload: RealtimeReadReceiptEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`event: read_receipt\ndata: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // closed
        }
      };

      realtimeBus.on(msgEvent, onMessage);
      realtimeBus.on(readEvent, onReadReceipt);
      controller.enqueue(encoder.encode(": connected\n\n"));

      const pingTimer = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          // ignore
        }
      }, 20000);

      cleanup = () => {
        clearInterval(pingTimer);
        realtimeBus.off(msgEvent, onMessage);
        realtimeBus.off(readEvent, onReadReceipt);
      };

      req.signal.addEventListener("abort", () => {
        cleanup?.();
        try {
          controller.close();
        } catch {
          // closed
        }
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
