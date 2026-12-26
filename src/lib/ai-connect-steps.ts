/** How to add the private link in each AI app. Shown in the editor and in the demo. */
export const AI_CONNECT_STEPS = {
  Claude: [
    "Open claude.ai, then Customize, then Connectors.",
    "Press Add, then Add custom connector.",
    "Paste the link, press Continue, then Add.",
  ],
  ChatGPT: [
    "Open ChatGPT and press Plugins in the menu.",
    "Press Add custom MCP server. If you don't see it, turn on Developer mode in Settings first.",
    "Type the name Thinkspace and paste the link.",
    "Under Authentication, choose No authentication, then save.",
  ],
  Other: [
    "Open your app's MCP or connector settings.",
    "Add a remote server (Streamable HTTP) and paste the link.",
    "No password or sign-in is needed.",
  ],
} as const;

export type AiApp = keyof typeof AI_CONNECT_STEPS;
