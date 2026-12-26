import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const SETTING_KEYS = [
  "push-notifications",
  "email-notifications",
  "auto-approve-posts",
  "two-factor-auth",
  "login-alerts",
];

const DEFAULT_SETTINGS: Record<string, boolean> = {
  "push-notifications": false,
  "email-notifications": true,
  "auto-approve-posts": false,
  "two-factor-auth": true,
  "login-alerts": true,
};

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const rows = await prisma.adminSetting.findMany();
    const settings: Record<string, boolean> = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    return NextResponse.json({ success: true, message: "", data: { settings } });
  } catch (err) {
    console.error("Admin settings GET error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load settings.", data: null },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const key = typeof body.key === "string" ? body.key.trim() : "";
    const value = Boolean(body.value);

    if (!SETTING_KEYS.includes(key)) {
      return NextResponse.json(
        { success: false, message: "Unknown setting key.", data: null },
        { status: 400 }
      );
    }

    await prisma.adminSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });

    const rows = await prisma.adminSetting.findMany();
    const settings: Record<string, boolean> = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      settings[row.key] = row.value;
    }

    return NextResponse.json({
      success: true,
      message: "Setting saved.",
      data: { settings },
    });
  } catch (err) {
    console.error("Admin settings PATCH error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to save setting.", data: null },
      { status: 500 }
    );
  }
}
