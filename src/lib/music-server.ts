import { MusicTrack, ProfileMusic } from "./music";

interface MusicRow {
  profileMusic: string | null;
  musicTracks: unknown;
  musicPublic: boolean;
}

export function musicFromRow(row: MusicRow | null): ProfileMusic {
  if (!row) return { tracks: [] };
  const stored: Array<Omit<MusicTrack, "isPublic"> & { isPublic?: boolean }> = Array.isArray(
    row.musicTracks
  )
    ? (row.musicTracks as unknown as MusicTrack[])
    : row.profileMusic
    ? [{ url: row.profileMusic, title: "Profile music", duration: 0 }]
    : [];
  // Songs saved before each had its own setting follow the old shared one.
  return { tracks: stored.map((t) => ({ ...t, isPublic: t.isPublic ?? row.musicPublic })) };
}

/** Everyone but the owner gets only the public songs. */
export function musicForViewer(
  row: MusicRow | null,
  ownerId: number,
  viewerId: number | null
): ProfileMusic {
  const { tracks } = musicFromRow(row);
  return { tracks: ownerId === viewerId ? tracks : tracks.filter((t) => t.isPublic) };
}
