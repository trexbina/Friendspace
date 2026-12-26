/**
 * Files in /public. Change the name when the video changes, so browsers fetch the new one.
 * The voice is computer made, with the Kokoro "af_heart" voice (Apache 2.0).
 */
export const TUTORIAL_VIDEO = {
  mp4: "/videos/tutorial-3.mp4",
  poster: "/videos/tutorial-3.jpg",
};

/** In seconds. */
export const TUTORIAL_LENGTH = 111;

/** Where each part starts, in seconds. */
export const TUTORIAL_CHAPTERS: Array<{ label: string; at: number }> = [
  { label: "Profile", at: 3.6 },
  { label: "Music", at: 22.7 },
  { label: "Share Space", at: 42.7 },
  { label: "Write with AI", at: 59.1 },
  { label: "Friends", at: 68.2 },
  { label: "Messages", at: 77.3 },
  { label: "Notifications", at: 87 },
  { label: "Settings", at: 93.7 },
];
