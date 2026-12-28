/**
 * Adds two example groups, once, owned by the admin: a public one and a private
 * one, each with threads and a Share Space. Runs on production deploys.
 * They are normal groups: once edited or deleted they stay that way.
 */
import { PrismaClient } from "@prisma/client";

const STEP = "example-groups-1";

const text = (value) => ({ type: "text", text: value });
const p = (value) => ({ type: "paragraph", content: [text(value)] });
const h = (value) => ({ type: "heading", attrs: { level: 2 }, content: [text(value)] });
const list = (items) => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [p(item)] })),
});
const image = (name, alt) => ({
  type: "image",
  attrs: { src: `/images/threads/${name}.jpg`, size: "medium", alt },
});

const DESIGN = {
  accentColor: "#2b7ddb",
  backgroundColor: "#ffffff",
  surfaceStyle: "clean-light",
  layoutStyle: "showcase",
  fontStyle: "modern",
  emblemIcon: "sparkles",
  bannerPreset: "aqua-cobalt",
  bannerPosition: 50,
  bannerHeight: "medium",
  headerAlign: "left",
  corners: "round",
  backdrop: "banner",
  infobox: "show",
};

const EVERYTHING = ["threads", "spaces", "comment", "moderate", "members", "settings"];

const GROUPS = [
  {
    name: "Idea Board (example)",
    description:
      "An example of a public group. Everyone can read it. Join to post your own idea, comment and vote.",
    coverImage: "/images/threads/idea.jpg",
    coverPosition: 70,
    isPrivate: false,
    roles: null,
    threads: [
      {
        title: "What small idea would make your school or town better?",
        topic: "Questions",
        content: [
          p("It does not have to be big or expensive. A bench in the shade, a shared bookshelf, a sign that people can actually read."),
          h("How to answer"),
          list([
            "Say the idea in one sentence.",
            "Say who it helps.",
            "Say what the first step would be.",
          ]),
          p("Vote for the ideas you would help with."),
        ],
        comment: "I'll start: a box at the library where you can leave a question and someone answers it.",
      },
      {
        title: "Show us your workspace",
        topic: "Life",
        content: [
          image("laptop", "A person on the phone at a table with a laptop and coffee"),
          p("A desk, a kitchen table or a corner of a cafe. Where do you get your best ideas, and what do you always keep near you?"),
        ],
        comment: "A notebook. I lose ideas when I open the laptop first.",
      },
    ],
    page: {
      title: "Community garden",
      tagline: "Turn an empty lot into a place to grow food",
      description:
        "This is an example page. It shows how a group can keep one idea in one place.\n\nWe want to use the empty lot behind the school to grow vegetables together. Each family takes care of one bed, and we share what grows.",
      sections: [
        {
          id: "sec_plan",
          title: "Plan",
          content: "• Week 1: ask the owner of the lot\n• Week 2: clean up together\n• Week 3: build six beds\n• Week 4: plant",
        },
        {
          id: "sec_need",
          title: "What we need",
          content: "• Wood for the beds\n• Soil and seeds\n• Two water cans\n• Ten people on a Saturday morning",
        },
      ],
      infobox: {
        image: null,
        rows: [
          { label: "Status", value: "Looking for people" },
          { label: "Cost", value: "Small" },
        ],
      },
      design: { ...DESIGN, accentColor: "#15803d", bannerPreset: "forest", emblemIcon: "sparkles" },
      comment: "Which day works best for you, Saturday or Sunday?",
    },
  },
  {
    name: "Idea Space (example)",
    description:
      "An example of a private group for creatives. Only members can see what is inside. Ask to join to try it.",
    coverImage: "/images/threads/mountains.jpg",
    coverPosition: 50,
    isPrivate: true,
    // Shows how roles work: an Editor helps, a Reader only reads.
    roles: [
      { id: "admin", name: "Admin", can: EVERYTHING },
      { id: "r_editor", name: "Editor", can: ["threads", "spaces", "comment", "moderate"] },
      { id: "r_reader", name: "Reader", can: [] },
      { id: "member", name: "Member", can: ["threads", "spaces", "comment"] },
    ],
    threads: [
      {
        title: "Start here: how we give feedback",
        topic: "General",
        content: [
          p("People share unfinished work here, so please be kind and clear."),
          list([
            "Say what already works.",
            "Ask one question.",
            "Suggest one change, not ten.",
          ]),
          p("What you read here stays here."),
        ],
        comment: "Post your first draft whenever you are ready. Rough is fine.",
      },
      {
        title: "First draft: a short film about a lost letter",
        topic: "Stories",
        content: [
          image("lake", "A calm lake with mountains behind it"),
          p("A postman finds a letter that is thirty years late. He decides to bring it himself. The whole film is his walk around the lake to the last house."),
          h("What I am not sure about"),
          p("Should we learn what the letter says, or should it stay closed?"),
        ],
        comment: "Keep it closed. The look on her face can tell us enough.",
      },
    ],
    page: {
      title: "The Late Letter: film plan",
      tagline: "Everything for the short film in one place",
      description:
        "This is an example page in a private group. Only members can open it, and also its files.\n\nA ten minute film about a postman and a letter that is thirty years late. Two actors, one lake, one day of filming.",
      sections: [
        {
          id: "sec_story",
          title: "Story",
          content: "1. He finds the letter behind a drawer\n2. He walks around the lake\n3. He meets the woman at the last house\n4. She holds the letter, and does not open it",
        },
        {
          id: "sec_todo",
          title: "To do",
          content: "• Find the house\n• Ask about filming at the lake\n• Borrow a postman's bag",
        },
      ],
      infobox: {
        image: null,
        rows: [
          { label: "Length", value: "10 minutes" },
          { label: "Actors", value: "2" },
          { label: "Status", value: "First draft" },
        ],
      },
      design: { ...DESIGN, accentColor: "#7c3aed", bannerPreset: "violet-glow" },
      comment: "I know someone with an old postman's bag. I'll ask.",
    },
  },
];

const words = (node) =>
  node.type === "text" ? node.text : (node.content ?? []).map(words).join(node.type === "paragraph" || node.type === "heading" ? "" : "\n");

async function addExamples(prisma) {
  if (await prisma.setupStep.findUnique({ where: { name: STEP } })) {
    console.log("Example groups were added before.");
    return;
  }
  const email = (process.env.ADMIN_EMAIL || "admin@friendspace.local").trim().toLowerCase();
  const admin = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (admin?.role !== "admin") {
    console.log("There is no admin account yet, so no example groups were added.");
    return;
  }
  const userId = admin.id;
  const now = Date.now();
  await prisma.$transaction([
    prisma.setupStep.create({ data: { name: STEP } }),
    ...GROUPS.map(({ threads, page: { comment, ...page }, roles, ...group }) =>
      prisma.group.create({
        data: {
          ...group,
          ...(roles && { roles }),
          members: { create: { userId, role: "owner", status: "active" } },
          threads: {
            create: threads.map(({ content, comment, ...thread }, i) => {
              const doc = { type: "doc", content };
              const all = words(doc);
              const createdAt = new Date(now - i * 60_000);
              return {
                ...thread,
                userId,
                content: doc,
                text: all,
                excerpt: all.replace(/\s+/g, " ").trim().slice(0, 300),
                thumbnail: content.find((n) => n.type === "image")?.attrs.src ?? null,
                design: { ...DESIGN, cover: "none" },
                createdAt,
                // Same as threadHotRank() for a thread without votes.
                hotRank: createdAt.getTime() / 45_000_000,
                comments: { create: { userId, text: comment } },
              };
            }),
          },
          shareSpaces: {
            create: {
              ...page,
              userId,
              category: "Idea",
              visibility: "group",
              comments: { create: { userId, commentText: comment } },
            },
          },
        },
      })
    ),
  ]);
  console.log(`Added ${GROUPS.length} example groups.`);
}

const prisma = new PrismaClient();
addExamples(prisma)
  // Examples are a nice extra, so a problem here never stops a deploy.
  .catch((err) => console.error("Example groups were not added:", err.message))
  .finally(() => prisma.$disconnect());
