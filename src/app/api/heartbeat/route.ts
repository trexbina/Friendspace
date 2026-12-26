import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

async function updateHeartbeat() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    await prisma.user.update({
      where: { id: auth.user.id },
      data: { lastSeen: new Date() },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Heartbeat error:", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}

export async function GET() {
  return updateHeartbeat();
}

export async function POST() {
  return updateHeartbeat();
}
