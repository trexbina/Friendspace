import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  AUDIO_MIME_TYPES,
  deleteUploadedFile,
  readUpload,
  saveUploadedFile,
} from "@/lib/uploads";
import { MAX_TRACKS, MAX_TRACK_BYTES, MAX_TRACK_SECONDS, ProfileMusic } from "@/lib/music";
import { musicFromRow } from "@/lib/music-server";

const fail = (error: string, status = 400) =>
  NextResponse.json({ success: false, error }, { status });

async function loadMusic(userId: number): Promise<ProfileMusic> {
  return musicFromRow(await prisma.userUiSettings.findUnique({ where: { userId } }));
}

async function saveMusic(userId: number, music: ProfileMusic) {
  const data = {
    musicTracks: music.tracks as unknown as Prisma.InputJsonValue,
    profileMusic: null,
  };
  await prisma.userUiSettings.upsert({
    where: { userId },
    update: data,
    create: { userId, settings: {}, ...data },
  });
  return NextResponse.json({ success: true, music });
}

/** Adds one song. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  let storedUrl: string | null = null;
  try {
    const formData = await req.formData();
    const file = await readUpload(formData, "profileMusic", auth.user.id);
    if (!file) return fail("No audio file provided.");

    const saved = await saveUploadedFile(
      file,
      "profile_music",
      AUDIO_MIME_TYPES,
      MAX_TRACK_BYTES,
      `music_${auth.user.id}`
    );
    storedUrl = saved.url;

    const duration = Number(formData.get("duration"));
    if (!(duration > 0)) throw new Error("Could not read the length of this song.");
    if (duration > MAX_TRACK_SECONDS + 1) throw new Error("Songs can be up to 5 minutes long.");

    const music = await loadMusic(auth.user.id);
    if (music.tracks.length >= MAX_TRACKS) {
      throw new Error(`You can add up to ${MAX_TRACKS} songs. Remove one first.`);
    }

    const title = file.name.replace(/\.[^.]+$/, "").trim().slice(0, 100) || "Untitled";
    return await saveMusic(auth.user.id, {
      tracks: [
        ...music.tracks,
        { url: saved.url, title, duration: Math.round(duration), isPublic: true },
      ],
    });
  } catch (err) {
    console.error("Music upload error:", err);
    await deleteUploadedFile(storedUrl);
    return fail(err instanceof Error ? err.message : "Upload failed.");
  }
}

/** Makes one song public or private, or all of them when no url is given. */
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  if (typeof body?.isPublic !== "boolean") return fail("Invalid setting.");
  const music = await loadMusic(auth.user.id);
  if (body.url !== undefined && !music.tracks.some((t) => t.url === body.url)) {
    return fail("Song not found.", 404);
  }
  return saveMusic(auth.user.id, {
    tracks: music.tracks.map((t) =>
      body.url === undefined || t.url === body.url ? { ...t, isPublic: body.isPublic } : t
    ),
  });
}

/** Removes one song and its file. */
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const url = req.nextUrl.searchParams.get("url");
  const music = await loadMusic(auth.user.id);
  // Only a song on this user's own list can be deleted.
  if (!music.tracks.some((t) => t.url === url)) return fail("Song not found.", 404);
  const response = await saveMusic(auth.user.id, {
    tracks: music.tracks.filter((t) => t.url !== url),
  });
  await deleteUploadedFile(url);
  return response;
}
