import { MusicTrack, NO_MUSIC, ProfileMusic } from "./music";

interface MusicRow {
  profileMusic: string | null;
  musicTracks: unknown;
  musicPublic: boolean;
}

export function musicFromRow(row: MusicRow | null): ProfileMusic {
  if (!row) return NO_MUSIC;
  const tracks = Array.isArray(row.musicTracks)
    ? (row.musicTracks as MusicTrack[])
    : row.profileMusic
    ? [{ url: row.profileMusic, title: "Profile music", duration: 0 }]
    : [];
  return { tracks, isPublic: row.musicPublic };
}

/** Hides the songs from everyone but their owner when set to "Only me". */
export function musicForViewer(
  row: MusicRow | null,
  ownerId: number,
  viewerId: number | null
): ProfileMusic {
  const music = musicFromRow(row);
  return music.isPublic || ownerId === viewerId ? music : { tracks: [], isPublic: false };
}
