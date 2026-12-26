import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { NO_MUSIC } from "@/lib/music";
import { musicForViewer } from "@/lib/music-server";
import { isStoredUpload } from "@/lib/uploads";
import type { UploadPurpose } from "@/lib/upload-purposes";
import { DEFAULT_THEME_SETTINGS, ThemeSettingsData } from "@/lib/constants";

function formatSettings(row: {
  settings: unknown;
  backgroundImage: string | null;
  imageMode: string;
}): ThemeSettingsData {
  const s = (row.settings && typeof row.settings === "object"
    ? row.settings
    : {}) as Record<string, unknown>;
  return {
    themeColor:
      typeof s.themeColor === "string" && s.themeColor
        ? s.themeColor
        : DEFAULT_THEME_SETTINGS.themeColor,
    backgroundColor:
      typeof s.backgroundColor === "string" && s.backgroundColor
        ? s.backgroundColor
        : DEFAULT_THEME_SETTINGS.backgroundColor,
    bioLabelColor:
      typeof s.bioLabelColor === "string" && s.bioLabelColor
        ? s.bioLabelColor
        : DEFAULT_THEME_SETTINGS.bioLabelColor,
    bioValueColor:
      typeof s.bioValueColor === "string" && s.bioValueColor
        ? s.bioValueColor
        : DEFAULT_THEME_SETTINGS.bioValueColor,
    backgroundImage: row.backgroundImage || null,
    backgroundImageMode: row.imageMode === "tile" ? "tile" : "fit",
  };
}

export async function GET(req: NextRequest) {
  try {
    const userIdParam = req.nextUrl.searchParams.get("userId");
    const session = await getSessionUser();
    let targetId = userIdParam ? Number(userIdParam) : 0;
    if (!Number.isInteger(targetId) || targetId <= 0) {
      if (!session) {
        return NextResponse.json({
          success: true,
          settings: DEFAULT_THEME_SETTINGS,
          music: NO_MUSIC,
        });
      }
      targetId = session.id;
    }

    const row = await prisma.userUiSettings.findUnique({
      where: { userId: targetId },
    });

    return NextResponse.json({
      success: true,
      settings: row ? formatSettings(row) : DEFAULT_THEME_SETTINGS,
      music: musicForViewer(row, targetId, session?.id ?? null),
    });
  } catch (err) {
    console.error("Get theme error:", err);
    return NextResponse.json({
      success: true,
      settings: DEFAULT_THEME_SETTINGS,
      music: NO_MUSIC,
    });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const raw = (body.settings && typeof body.settings === "object"
      ? body.settings
      : {}) as Record<string, unknown>;

    const cleanStr = (val: unknown, fallback: string) =>
      typeof val === "string" && val.trim().length > 0 && val.trim().length <= 100
        ? val.trim()
        : fallback;

    const cleanPath = (val: unknown, purpose: UploadPurpose): string | null =>
      isStoredUpload(val, purpose) ? val : null;

    const colorSettings = {
      themeColor: cleanStr(raw.themeColor, DEFAULT_THEME_SETTINGS.themeColor),
      backgroundColor: cleanStr(
        raw.backgroundColor,
        DEFAULT_THEME_SETTINGS.backgroundColor
      ),
      bioLabelColor: cleanStr(
        raw.bioLabelColor,
        DEFAULT_THEME_SETTINGS.bioLabelColor
      ),
      bioValueColor: cleanStr(
        raw.bioValueColor,
        DEFAULT_THEME_SETTINGS.bioValueColor
      ),
    };

    const backgroundImage = cleanPath(
      raw.backgroundImage,
      "background_images"
    );
    const imageMode = raw.backgroundImageMode === "tile" ? "tile" : "fit";

    const saved = await prisma.userUiSettings.upsert({
      where: { userId: auth.user.id },
      update: {
        settings: colorSettings,
        backgroundImage,
        imageMode,
      },
      create: {
        userId: auth.user.id,
        settings: colorSettings,
        backgroundImage,
        imageMode,
      },
    });

    return NextResponse.json({ success: true, settings: formatSettings(saved) });
  } catch (err) {
    console.error("Save theme error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to save theme settings." },
      { status: 500 }
    );
  }
}
