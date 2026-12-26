import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

/** Marks the tutorial as finished or skipped, so it doesn't open again. */
export async function POST() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  await prisma.user.update({ where: { id: auth.user.id }, data: { tutorialDone: true } });
  return NextResponse.json({ success: true });
}
