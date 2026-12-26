export interface MusicTrack {
  url: string;
  title: string;
  /** Length in seconds. 0 when unknown. */
  duration: number;
  /** False when only the owner can hear it. */
  isPublic: boolean;
}

export interface ProfileMusic {
  tracks: MusicTrack[];
}

export const MAX_TRACKS = 5;
export const MAX_TRACK_BYTES = 50 * 1024 * 1024;
export const MAX_TRACK_SECONDS = 5 * 60;

export const NO_MUSIC: ProfileMusic = { tracks: [] };

export function formatDuration(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
