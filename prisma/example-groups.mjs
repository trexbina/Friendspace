/**
 * Adds example groups, owned by the admin: public and private ones, each with
 * threads and a Share Space. Every set is added once, on a production deploy.
 * They are normal groups: once edited or deleted they stay that way.
 */
import { PrismaClient } from "@prisma/client";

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

const FIRST_SET = [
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

const SECOND_SET = [
  {
    name: "Weekend Trips (example)",
    description: "An example of a public group. Share places that are easy to visit in one or two days. Anyone can join.",
    coverImage: "/images/threads/lake.jpg",
    coverPosition: 45,
    isPrivate: false,
    roles: null,
    threads: [
      {
        title: "A quiet lake for a slow weekend",
        topic: "Life",
        content: [
          image("lake", "A calm lake with mountains behind it"),
          p("No shops, no loud music, just water and mountains. Go early, because the lake is still before the wind starts."),
          h("Bring these"),
          list(["Food and water for the day", "A warm layer", "A bag for your trash"]),
        ],
        comment: "How long is the walk from the road to the water?",
      },
      {
        title: "Best place to see the mountains in the morning?",
        topic: "Questions",
        content: [
          image("mountains", "Snowy mountains in the early light"),
          p("I want to take one good photo at sunrise. I can walk about an hour. Where would you go?"),
        ],
        comment: "Try the hill on the east side. The light reaches the mountains first.",
      },
    ],
    page: {
      title: "Weekend at the lake",
      tagline: "A simple two day plan that anyone can copy",
      bannerImage: "/images/threads/mountains.jpg",
      description: "This is an example page. Copy the plan and change it for your own trip.\n\n![The lake at sunrise](/images/threads/lake.jpg)\n\nThe best part is the first hour after sunrise, when the water works like a mirror.",
      sections: [
        { id: "sec_1", title: "Day by day", content: "{b}Saturday{/b}\n\u2022 Arrive before noon\n\u2022 Short walk along the shore\n\u2022 Dinner outside\n\n{b}Sunday{/b}\n\u2022 Photos at sunrise\n\u2022 Slow breakfast\n\u2022 Home by four" },
        { id: "sec_2", title: "Packing list", content: "\u2022 Warm layer\n\u2022 Water bottle\n\u2022 Offline map\n\u2022 Small light" },
      ],
      infobox: {
        image: "/images/threads/lake.jpg",
        rows: [
          { label: "Good for", value: "2 to 6 people" },
          { label: "Cost", value: "Low" },
          { label: "Best time", value: "Early morning" },
        ],
      },
      design: { ...DESIGN, accentColor: "#0f766e", bannerPreset: "mint-wave" },
      comment: "We did this last month. Bring a second pair of socks!",
    },
  },
  {
    name: "Study Buddies (example)",
    description: "An example of a public group for students. Share notes, ask questions and study together.",
    coverImage: "/images/threads/desk.jpg",
    coverPosition: 55,
    isPrivate: false,
    roles: null,
    threads: [
      {
        title: "My simple way to study for one hour",
        topic: "School",
        content: [
          image("desk", "A laptop, papers and two cups on a wooden table"),
          p("I stopped studying for four hours in a row. One good hour works better for me."),
          list(["5 minutes: write what I want to learn", "40 minutes: study, with the phone in another room", "15 minutes: explain it out loud without notes"]),
        ],
        comment: "The last part helps me the most. If I can't explain it, I don't know it yet.",
      },
      {
        title: "Do you study better alone or with friends?",
        topic: "Questions",
        content: [
          image("notes", "A notebook, a tablet and colored notes on a table"),
          p("Alone I am faster. With friends I remember more. What works for you, and for which subject?"),
        ],
        comment: "Alone for math, together for history.",
      },
    ],
    page: {
      title: "Exam week plan",
      tagline: "One calm week, one subject a day",
      bannerImage: "/images/threads/desk.jpg",
      description: "This is an example page. It shows how a study group can keep a plan in one place.\n\n![Our study table](/images/threads/desk.jpg)\n\nWrite each topic on a small note. Move it to the done side when you can explain it to someone.",
      sections: [
        { id: "sec_1", title: "Week plan", content: "\u2022 Monday: math\n\u2022 Tuesday: science\n\u2022 Wednesday: history\n\u2022 Thursday: language\n\u2022 Friday: go back to the hard parts" },
        { id: "sec_2", title: "Rules", content: "\u2022 Start on time\n\u2022 No phones for 40 minutes\n\u2022 Ask when you are stuck" },
      ],
      infobox: {
        image: "/images/threads/notes.jpg",
        rows: [
          { label: "Where", value: "Library or online" },
          { label: "Time", value: "4 to 6 in the afternoon" },
          { label: "Status", value: "Open" },
        ],
      },
      design: { ...DESIGN, accentColor: "#b45309", bannerPreset: "golden-hour" },
      comment: "Can we start with science on Monday?",
    },
  },
  {
    name: "Barkada (example)",
    description: "An example of a private group for close friends. Only members can see the plans and photos inside.",
    coverImage: "/images/threads/friends.jpg",
    coverPosition: 35,
    isPrivate: true,
    roles: null,
    threads: [
      {
        title: "Photo from last weekend",
        topic: "Life",
        content: [
          image("friends", "Four friends laughing together in the sun"),
          p("Nobody was ready, and that is why this one is the best. Post yours in a new thread."),
        ],
        comment: "This needs to be printed and framed.",
      },
      {
        title: "Where do we go next?",
        topic: "Questions",
        content: [
          image("mountains", "Snowy mountains in the early light"),
          p("Three choices. Write your pick in a comment, and we decide on Friday."),
          list(["Mountains, for the cold air", "The lake, for swimming", "Stay home and cook together"]),
        ],
        comment: "Mountains! I can drive.",
      },
    ],
    page: {
      title: "Birthday surprise plan",
      tagline: "Shh, only this group can see it",
      bannerImage: "/images/threads/friends.jpg",
      description: "This is an example page in a private group. People outside cannot open it.\n\n![The whole group](/images/threads/friends.jpg)\n\nWe meet one hour early. Someone keeps the birthday person busy until six.",
      sections: [
        { id: "sec_1", title: "Who does what", content: "\u2022 Ana: cake\n\u2022 Ben: music\n\u2022 Carlo: keep them busy\n\u2022 Dina: photos" },
        { id: "sec_2", title: "Budget", content: "\u2022 Food: 1,500\n\u2022 Cake: 700\n\u2022 Decorations: 300" },
      ],
      infobox: {
        image: "/images/threads/friends.jpg",
        rows: [
          { label: "When", value: "Saturday, 6 in the evening" },
          { label: "Where", value: "Ben's house" },
          { label: "Status", value: "Secret" },
        ],
      },
      design: { ...DESIGN, accentColor: "#be185d", bannerPreset: "berry" },
      comment: "I'll bring the speaker.",
    },
  },
  {
    name: "Startup Team (example)",
    description: "An example of a private group for a small team. Plans and drafts stay with the members.",
    coverImage: "/images/threads/notes.jpg",
    coverPosition: 50,
    isPrivate: true,
    roles: null,
    threads: [
      {
        title: "Notes from our first meeting",
        topic: "Tech",
        content: [
          image("idea", "Two people talking over a notebook at a cafe table"),
          p("We agreed on one thing: make the smallest version first."),
          h("What we decided"),
          list(["One page where people can order", "No app for now", "Show it to ten people before we build more"]),
        ],
        comment: "I can ask five people from my class.",
      },
      {
        title: "Which name do you like?",
        topic: "Questions",
        content: [
          image("desk", "A laptop, papers and two cups on a wooden table"),
          p("We have two left: Daily Cup and Corner Brew. Vote in the comments and say why."),
        ],
        comment: "Daily Cup. It is easier to say on the phone.",
      },
    ],
    page: {
      title: "Coffee cart: business plan",
      tagline: "Everything about our small idea in one place",
      bannerImage: "/images/threads/notes.jpg",
      description: "This is an example page in a private group. Only members can open it.\n\n![Our first meeting](/images/threads/idea.jpg)\n\nWe sell good coffee near the school gate in the morning. Small menu, fast line, fair price.",
      sections: [
        { id: "sec_1", title: "Steps", content: "1. Test the coffee with ten people\n2. Ask for permission at the gate\n3. Rent a cart for two weeks\n4. Count what we sell" },
        { id: "sec_2", title: "Money", content: "\u2022 Cart for two weeks: 3,000\n\u2022 Coffee and milk: 2,000\n\u2022 Cups: 500" },
      ],
      infobox: {
        image: "/images/threads/desk.jpg",
        rows: [
          { label: "Team", value: "4 people" },
          { label: "Start", value: "Next month" },
          { label: "Status", value: "Testing" },
        ],
      },
      design: { ...DESIGN, accentColor: "#2b7ddb", bannerPreset: "aqua-cobalt" },
      comment: "I found a cart we can rent by the week.",
    },
  },
];

const words = (node) =>
  node.type === "text" ? node.text : (node.content ?? []).map(words).join(node.type === "paragraph" || node.type === "heading" ? "" : "\n");

async function addExamples(prisma, step, groups) {
  if (await prisma.setupStep.findUnique({ where: { name: step } })) {
    console.log(`${step} were added before.`);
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
    prisma.setupStep.create({ data: { name: step } }),
    ...groups.map(({ threads, page: { comment, ...page }, roles, ...group }) =>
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
  console.log(`Added ${groups.length} example groups.`);
}

const prisma = new PrismaClient();
addExamples(prisma, "example-groups-1", FIRST_SET)
  .then(() => addExamples(prisma, "example-groups-2", SECOND_SET))
  // Examples are a nice extra, so a problem here never stops a deploy.
  .catch((err) => console.error("Example groups were not added:", err.message))
  .finally(() => prisma.$disconnect());
