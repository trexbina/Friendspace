/**
 * Files in /public. Change the name when the video changes, so browsers fetch the new one.
 * The voice is computer made, with the ElevenLabs voice "Lori - Happy and sweet".
 */
export const TUTORIAL_VIDEO = {
  mp4: "/videos/tutorial-4.mp4",
  poster: "/videos/tutorial-4.jpg",
};

/** In seconds. */
export const TUTORIAL_LENGTH = 125;

/** Where each part starts, in seconds. */
export const TUTORIAL_CHAPTERS: Array<{ label: string; at: number }> = [
  { label: "Profile", at: 4.3 },
  { label: "Music", at: 27.2 },
  { label: "Share Space", at: 50.3 },
  { label: "Write with AI", at: 68.9 },
  { label: "Friends", at: 78.4 },
  { label: "Messages", at: 89.1 },
  { label: "Notifications", at: 99.7 },
  { label: "Settings", at: 107.9 },
];
