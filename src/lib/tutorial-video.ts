/**
 * Files in /public. Change the name when the video changes, so browsers fetch the new one.
 * The voice is computer made, with the Piper "LibriTTS (high)" voice (CC BY 4.0).
 */
export const TUTORIAL_VIDEO = {
  mp4: "/videos/tutorial-2.mp4",
  poster: "/videos/tutorial-2.jpg",
};

/** Where each part starts, in seconds. */
export const TUTORIAL_CHAPTERS: Array<{ label: string; at: number }> = [
  { label: "Profile", at: 4.5 },
  { label: "Music", at: 22.6 },
  { label: "Share Space", at: 42.8 },
  { label: "Write with AI", at: 60.6 },
  { label: "Friends", at: 69.9 },
  { label: "Messages", at: 78.2 },
  { label: "Notifications", at: 88.1 },
  { label: "Settings", at: 95.3 },
];
