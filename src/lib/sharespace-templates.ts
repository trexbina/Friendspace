import type { ShareSpaceDesign } from "./sharespace";

export interface ShareSpaceTemplate {
  id: string;
  label: string;
  hint: string;
  title: string;
  tagline: string;
  category: string;
  description: string;
  sections: Array<{ title: string; content: string }>;
  design: Partial<ShareSpaceDesign>;
}

/** Starting points that fill the form. The author edits them before publishing. */
export const SHARE_SPACE_TEMPLATES: ShareSpaceTemplate[] = [
  {
    id: "app-idea",
    label: "App idea",
    hint: "Problem, solution, roadmap",
    title: "Campus Carpool",
    tagline: "Share rides with students going your way",
    category: "Idea",
    description:
      "Getting to campus is slow and expensive, and most cars arrive with empty seats.\n\nCampus Carpool matches students who live near each other and have classes at the same time.\n\nWho it helps:\n• Students without a car\n• Drivers who want to split fuel costs\n• Campuses that are short on parking",
    sections: [
      {
        title: "How it works",
        content:
          "1. Add your class schedule and pickup area.\n2. See drivers and riders who match.\n3. Agree on a price and a meeting point.\n4. Rate the ride afterwards.",
      },
      {
        title: "Roadmap",
        content:
          "Step 1: Test with one class section.\nStep 2: Add ride reminders.\nStep 3: Open it to the whole campus.",
      },
    ],
    design: { emblemIcon: "rocket", bannerPreset: "aqua-cobalt", accentColor: "#2b7ddb" },
  },
  {
    id: "event",
    label: "Event plan",
    hint: "Schedule and what to bring",
    title: "Weekend Beach Cleanup",
    tagline: "Two hours, good company, a cleaner shore",
    category: "Project",
    description:
      "Join us for a relaxed morning cleaning up the beach. Everyone is welcome, and no experience is needed.\n\nWhere: add the meeting point\nWhen: add the date and time",
    sections: [
      {
        title: "Schedule",
        content: "7:00  Meet and get gloves\n7:30  Start cleaning\n9:00  Sort and weigh\n9:30  Breakfast together",
      },
      {
        title: "What to bring",
        content: "• Water bottle\n• Hat and sunscreen\n• Closed shoes\n• A friend",
      },
    ],
    design: {
      emblemIcon: "leaf",
      bannerPreset: "forest",
      accentColor: "#15803d",
      surfaceStyle: "soft-tint",
      backgroundColor: "#f6fbf4",
      fontStyle: "rounded",
    },
  },
  {
    id: "portfolio",
    label: "Portfolio",
    hint: "Show your work",
    title: "My Design Portfolio",
    tagline: "Selected work and how I made it",
    category: "Showcase",
    description:
      "Hi! I design simple, friendly interfaces.\n\nThis page collects the projects I enjoyed most. Add your images below and they appear as a gallery.",
    sections: [
      {
        title: "Process",
        content: "Research: talk to the people who will use it.\nSketch: try many ideas quickly.\nBuild: make it real, then test it.",
      },
      { title: "Contact", content: "Leave a comment here, or send me a message on my profile." },
    ],
    design: {
      emblemIcon: "camera",
      bannerPreset: "aurora",
      accentColor: "#8b5cf6",
      surfaceStyle: "dark-studio",
      headerAlign: "center",
      bannerHeight: "tall",
    },
  },
  {
    id: "notes",
    label: "Study notes",
    hint: "Lessons and links",
    title: "Web Development Notes",
    tagline: "Short lessons from my first year",
    category: "Docs",
    description:
      "My notes on building websites, written so a beginner can follow them.\n\nStart with the basics, then open the next tab. Attach your PDFs and spreadsheets so classmates can download them.",
    sections: [
      {
        title: "Basics",
        content: "HTML is the structure.\nCSS is the look.\nJavaScript is the behavior.",
      },
      { title: "Practice", content: "1. Build a profile page.\n2. Add a form.\n3. Save the data." },
    ],
    design: {
      emblemIcon: "book",
      bannerPreset: "sand",
      accentColor: "#b45309",
      surfaceStyle: "soft-tint",
      backgroundColor: "#fffbf2",
      fontStyle: "serif",
      layoutStyle: "editorial",
    },
  },
];
