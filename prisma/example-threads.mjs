/**
 * Adds two example threads, once, as the admin. Runs on production deploys.
 * They are normal threads: once edited or deleted they stay that way.
 */
import { PrismaClient } from "@prisma/client";

// A new name adds the examples that are missing once more.
const STEP = "example-threads-2";

const text = (value, ...marks) => ({
  type: "text",
  text: value,
  ...(marks.length > 0 && { marks }),
});
const bold = (value) => text(value, { type: "bold" });
const p = (...content) => ({
  type: "paragraph",
  content: content.map((c) => (typeof c === "string" ? text(c) : c)),
});
const h = (value) => ({ type: "heading", attrs: { level: 2 }, content: [text(value)] });
const list = (type, items) => ({
  type,
  content: items.map((item) => ({ type: "listItem", content: [p(...[item].flat())] })),
});
const quote = (value) => ({ type: "blockquote", content: [p(value)] });
const image = (name, alt, size = "full") => ({
  type: "image",
  attrs: { src: `/images/threads/${name}.jpg`, size, alt },
});

const DESIGN = {
  backgroundColor: "#ffffff",
  layoutStyle: "showcase",
  emblemIcon: "sparkles",
  bannerHeight: "medium",
  backdrop: "banner",
  infobox: "show",
  cover: "photo",
};

const EXAMPLES = [
  {
    title: "How to plan a quiet weekend at a mountain lake",
    topic: "Life",
    coverImage: "/images/threads/lake.jpg",
    design: {
      ...DESIGN,
      accentColor: "#2b7ddb",
      surfaceStyle: "clean-light",
      fontStyle: "modern",
      bannerPreset: "aqua-cobalt",
      bannerPosition: 35,
      headerAlign: "left",
      corners: "round",
    },
    content: [
      p(
        "You do not need a long holiday to feel rested. ",
        bold("Two slow days near the water"),
        " can be enough, if you keep the plan small. Here is a simple way to do it."
      ),
      h("Before you go"),
      list("bulletList", [
        [bold("Check the weather twice."), " Mountains can be sunny in the morning and cold by dinner."],
        [bold("Pack one warm layer more"), " than you think you need."],
        [bold("Save the map offline."), " Many lakes have no phone signal."],
        [bold("Tell someone"), " where you are going and when you will be back."],
      ]),
      h("Wake up early once"),
      p(
        "The lake is calmest around sunrise. With no wind, the water works like a mirror and you can see the whole mountain twice."
      ),
      image("mountains", "Snowy mountains above a calm blue lake"),
      p(
        "For a photo like this, hold the phone low and close to the water, and put the shoreline in the middle of the picture."
      ),
      h("A plan for two days"),
      list("orderedList", [
        "Saturday morning: arrive, walk a short part of the shore, and eat outside.",
        "Saturday afternoon: read, draw or nap. Leave the phone in the bag.",
        "Sunday sunrise: take your photos while the water is still.",
        "Sunday noon: pack slowly and take all your trash home.",
      ]),
      quote("Leave the place a little cleaner than you found it."),
      p("Which lake or beach near you is good for a quiet weekend? Share it in the comments."),
    ],
  },
  {
    title: "5 small steps that turn an idea into a real project",
    topic: "School",
    coverImage: "/images/threads/idea.jpg",
    design: {
      ...DESIGN,
      accentColor: "#15803d",
      surfaceStyle: "soft-tint",
      backgroundColor: "#f6fbf4",
      fontStyle: "rounded",
      bannerPreset: "forest",
      bannerPosition: 84,
      headerAlign: "center",
      corners: "round",
    },
    content: [
      p(
        "Most ideas do not fail because they are bad. They stop because the first step looks too big. ",
        bold("Make the first step tiny"),
        ", and the rest gets easier."
      ),
      h("1. Write it in one sentence"),
      p("Try this: “I want to help ", bold("who"), " do ", bold("what"), ".” If it needs three sentences, it is still two ideas."),
      h("2. Show it to one person"),
      p("Draw it on paper, then meet or call a friend and explain it. Listen for the moment they get confused. That is the part to fix first."),
      image("laptop", "A smiling person on the phone, with a laptop and coffee on the table"),
      h("3. Build the smallest version"),
      p("Choose one thing it must do, and finish only that. For example:"),
      list("bulletList", [
        "An app idea can start as five drawings.",
        "A shop can start with one product.",
        "A video channel can start with one short video.",
      ]),
      h("4. Give it a date"),
      p("Pick a day this month to show it to people, even if it is not perfect. A date makes choices easier."),
      h("5. Keep what works"),
      p("Ask two questions: What did you like? What was hard? Then change ", bold("one"), " thing and try again."),
      quote("Done and shared teaches you more than perfect and hidden."),
      p("What idea are you working on now? Write it in one sentence in the comments."),
    ],
  },
];

const words = (node) =>
  node.type === "text" ? node.text : (node.content ?? []).map(words).join(node.type === "paragraph" || node.type === "heading" ? "" : "\n");

async function addExamples(prisma) {
  if (await prisma.setupStep.findUnique({ where: { name: STEP } })) {
    console.log("Example threads were added before.");
    return;
  }
  const email = (process.env.ADMIN_EMAIL || "admin@friendspace.local").trim().toLowerCase();
  const admin = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (admin?.role !== "admin") {
    console.log("There is no admin account yet, so no example threads were added.");
    return;
  }
  const existing = await prisma.thread.findMany({
    where: { userId: admin.id, title: { in: EXAMPLES.map((t) => t.title) } },
    select: { title: true },
  });
  const missing = EXAMPLES.filter((t) => !existing.some((e) => e.title === t.title));
  const now = Date.now();
  await prisma.$transaction([
    prisma.setupStep.create({ data: { name: STEP } }),
    ...missing.map(({ content, ...thread }, i) => {
      const doc = { type: "doc", content };
      const all = words(doc);
      const createdAt = new Date(now - i * 60_000);
      return prisma.thread.create({
        data: {
          ...thread,
          userId: admin.id,
          content: doc,
          text: all,
          excerpt: all.replace(/\s+/g, " ").slice(0, 300),
          thumbnail: thread.coverImage,
          createdAt,
          // Same as threadHotRank() for a thread without votes.
          hotRank: createdAt.getTime() / 45_000_000,
        },
      });
    }),
  ]);
  console.log(`Added ${missing.length} example threads.`);
}

const prisma = new PrismaClient();
addExamples(prisma)
  // Examples are a nice extra, so a problem here never stops a deploy.
  .catch((err) => console.error("Example threads were not added:", err.message))
  .finally(() => prisma.$disconnect());
