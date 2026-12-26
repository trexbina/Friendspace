export const UPLOAD_PURPOSES = [
  "post-image",
  "post-video",
  "chat",
  "album",
  "profile_photos",
  "cover_photos",
  "background_images",
  "profile_music",
  "sharespace-design",
  "sharespace-files",
] as const;

export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];
