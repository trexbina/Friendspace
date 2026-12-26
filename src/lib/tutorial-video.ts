/** Files in /public. Change the name when the video changes, so browsers fetch the new one. */
export const TUTORIAL_VIDEO = {
  mp4: "/videos/tutorial-1.mp4",
  webm: "/videos/tutorial-1.webm",
  poster: "/videos/tutorial-1.jpg",
};

/** Where each part starts, in seconds. */
export const TUTORIAL_CHAPTERS: Array<{ label: string; at: number }> = [
  { label: "Profile", at: 2.8 },
  { label: "Music", at: 17.1 },
  { label: "Share Space", at: 32.6 },
  { label: "Write with AI", at: 46.3 },
  { label: "Friends", at: 52.8 },
  { label: "Messages", at: 60.4 },
  { label: "Notifications", at: 68.4 },
  { label: "Settings", at: 74 },
];
