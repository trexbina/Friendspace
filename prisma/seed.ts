import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function ensureTimelineAlbum(userId: number) {
  const existing = await prisma.album.findFirst({
    where: { userId, title: "Timeline Photos" },
  });
  if (existing) return existing;
  return prisma.album.create({
    data: {
      userId,
      title: "Timeline Photos",
      description: "Photos shared on your timeline.",
    },
  });
}

async function ensureFriendship(u1: number, u2: number) {
  const [a, b] = u1 < u2 ? [u1, u2] : [u2, u1];
  await prisma.friendship.upsert({
    where: { user1Id_user2Id: { user1Id: a, user2Id: b } },
    update: {},
    create: { user1Id: a, user2Id: b },
  });
}

async function main() {
  console.log("Seeding Thinkspace database...");

  const adminHash = await bcrypt.hash("admin123", 10);
  const userHash = await bcrypt.hash("password123", 10);
  const now = new Date();

  const patrick = await prisma.user.upsert({
    where: { email: "admin@friendspace.local" },
    update: {},
    create: {
      email: "admin@friendspace.local",
      passwordHash: adminHash,
      firstname: "Patrick",
      lastname: "Bina",
      gender: "male",
      birthdate: new Date("1999-05-14"),
      country: "Philippines",
      role: "admin",
      status: "active",
      profileViews: 42,
      lastSeen: now,
      bio: [
        { label: "Hobbies:", value: "Building web apps & retro UI nostalgia" },
        { label: "Fave Food:", value: "Adobo & iced coffee" },
        { label: "Fave Artist:", value: "Daft Punk" },
        { label: "Relax Spot:", value: "By the beach at sunset" },
      ],
    },
  });

  const alex = await prisma.user.upsert({
    where: { email: "alex@friendspace.local" },
    update: {},
    create: {
      email: "alex@friendspace.local",
      passwordHash: userHash,
      firstname: "Alex",
      lastname: "Rivera",
      gender: "male",
      birthdate: new Date("1998-08-22"),
      country: "United States",
      role: "user",
      status: "active",
      profileViews: 19,
      lastSeen: new Date(now.getTime() - 2 * 60 * 1000),
      bio: [
        { label: "Hobbies:", value: "Photography & coffee hunting" },
        { label: "Fave Food:", value: "Ramen" },
        { label: "Fave Artist:", value: "Porter Robinson" },
        { label: "Relax Spot:", value: "Cozy rooftop cafe" },
      ],
    },
  });

  const maya = await prisma.user.upsert({
    where: { email: "maya@friendspace.local" },
    update: {},
    create: {
      email: "maya@friendspace.local",
      passwordHash: userHash,
      firstname: "Maya",
      lastname: "Santos",
      gender: "female",
      birthdate: new Date("2000-02-10"),
      country: "Canada",
      role: "user",
      status: "active",
      profileViews: 27,
      lastSeen: new Date(now.getTime() - 60 * 60 * 1000),
      bio: [
        { label: "Hobbies:", value: "Digital art & playlists" },
        { label: "Fave Food:", value: "Sushi" },
        { label: "Fave Artist:", value: "PinkPantheress" },
        { label: "Relax Spot:", value: "Botanical garden" },
      ],
    },
  });

  const jordan = await prisma.user.upsert({
    where: { email: "jordan@friendspace.local" },
    update: {},
    create: {
      email: "jordan@friendspace.local",
      passwordHash: userHash,
      firstname: "Jordan",
      lastname: "Cruz",
      gender: "male",
      birthdate: new Date("1997-11-03"),
      country: "Australia",
      role: "user",
      status: "active",
      profileViews: 11,
      lastSeen: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      bio: [
        { label: "Hobbies:", value: "Surfing & indie games" },
        { label: "Fave Food:", value: "Tacos" },
        { label: "Fave Artist:", value: "Tame Impala" },
        { label: "Relax Spot:", value: "Morning coastline" },
      ],
    },
  });

  // Theme settings
  await prisma.userUiSettings.upsert({
    where: { userId: patrick.id },
    update: {},
    create: {
      userId: patrick.id,
      settings: {
        themeColor: "#2b7ddb",
        backgroundColor: "#f5f7fb",
        bioLabelColor: "#8ea4bf",
        bioValueColor: "#334155",
      },
      imageMode: "fit",
    },
  });

  await prisma.userUiSettings.upsert({
    where: { userId: alex.id },
    update: {},
    create: {
      userId: alex.id,
      settings: {
        themeColor: "#8b5cf6",
        backgroundColor: "#f5f3ff",
        bioLabelColor: "#8b5cf6",
        bioValueColor: "#333333",
      },
      imageMode: "fit",
    },
  });

  await prisma.userUiSettings.upsert({
    where: { userId: maya.id },
    update: {},
    create: {
      userId: maya.id,
      settings: {
        themeColor: "#ec4899",
        backgroundColor: "#fdf2f8",
        bioLabelColor: "#ec4899",
        bioValueColor: "#333333",
      },
      imageMode: "fit",
    },
  });

  await prisma.userUiSettings.upsert({
    where: { userId: jordan.id },
    update: {},
    create: {
      userId: jordan.id,
      settings: {
        themeColor: "#2b7ddb",
        backgroundColor: "#f5f5f5",
        bioLabelColor: "#94a3b8",
        bioValueColor: "#333333",
      },
      imageMode: "fit",
    },
  });

  // Default Timeline Photos albums
  await ensureTimelineAlbum(patrick.id);
  await ensureTimelineAlbum(alex.id);
  await ensureTimelineAlbum(maya.id);
  await ensureTimelineAlbum(jordan.id);

  // Friendships: Patrick <-> Alex, Patrick <-> Maya
  await ensureFriendship(patrick.id, alex.id);
  await ensureFriendship(patrick.id, maya.id);

  // Pending friend request: Jordan -> Patrick
  await prisma.friendRequest.upsert({
    where: {
      senderId_receiverId: { senderId: jordan.id, receiverId: patrick.id },
    },
    update: {},
    create: {
      senderId: jordan.id,
      receiverId: patrick.id,
      status: "pending",
    },
  });

  // Sample posts (only if empty so seed stays idempotent)
  const existingPostCount = await prisma.post.count();
  if (existingPostCount === 0) {
    const post1 = await prisma.post.create({
      data: {
        wallOwnerId: patrick.id,
        authorId: patrick.id,
        content:
          "Welcome to the all-new Thinkspace on Next.js & PostgreSQL! Customize your profile theme, background wallpaper, and music using the docked sidebar button on the bottom left.",
        image: "/images/bluewater.jpg",
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      },
    });

    const post2 = await prisma.post.create({
      data: {
        wallOwnerId: patrick.id,
        authorId: alex.id,
        content:
          "Hey Patrick! Love the nostalgic Friendster vibes combined with the clean Next.js speed.",
        createdAt: new Date(now.getTime() - 60 * 60 * 1000),
      },
    });

    await prisma.post.create({
      data: {
        wallOwnerId: alex.id,
        authorId: alex.id,
        content: "Testing out my purple profile theme today!",
        createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
      },
    });

    await prisma.post.create({
      data: {
        wallOwnerId: maya.id,
        authorId: maya.id,
        content: "Just added a new playlist mood to my profile wall. Drop a comment!",
        createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      },
    });

    await prisma.like.createMany({
      data: [
        { postId: post1.id, userId: alex.id },
        { postId: post1.id, userId: maya.id },
        { postId: post2.id, userId: patrick.id },
      ],
      skipDuplicates: true,
    });

    await prisma.comment.createMany({
      data: [
        {
          postId: post1.id,
          userId: alex.id,
          commentText: "The aqua-to-cobalt header brings back so many memories!",
          createdAt: new Date(now.getTime() - 90 * 60 * 1000),
        },
        {
          postId: post1.id,
          userId: maya.id,
          commentText: "Can't wait to upload more photos to my album!",
          createdAt: new Date(now.getTime() - 75 * 60 * 1000),
        },
      ],
    });

    await prisma.message.createMany({
      data: [
        {
          senderId: alex.id,
          receiverId: patrick.id,
          messageText: "Hey! The new real-time chat is live!",
          isRead: false,
          createdAt: new Date(now.getTime() - 30 * 60 * 1000),
        },
        {
          senderId: maya.id,
          receiverId: patrick.id,
          messageText: "Are you free to test the photo albums later?",
          isRead: true,
          createdAt: new Date(now.getTime() - 4 * 60 * 60 * 1000),
        },
        {
          senderId: patrick.id,
          receiverId: maya.id,
          messageText: "Yes! Everything is ready to go.",
          isRead: true,
          createdAt: new Date(now.getTime() - 3.5 * 60 * 60 * 1000),
        },
      ],
    });

    await prisma.notification.createMany({
      data: [
        {
          userId: patrick.id,
          actorId: alex.id,
          type: "like",
          referenceId: post1.id,
          message: "Alex Rivera liked your post",
          isRead: false,
          createdAt: new Date(now.getTime() - 95 * 60 * 1000),
        },
        {
          userId: patrick.id,
          actorId: maya.id,
          type: "comment",
          referenceId: post1.id,
          message: "Maya Santos commented on your post",
          isRead: false,
          createdAt: new Date(now.getTime() - 75 * 60 * 1000),
        },
        {
          userId: patrick.id,
          actorId: alex.id,
          type: "posted",
          referenceId: post2.id,
          message: "Alex Rivera posted on your wall",
          isRead: false,
          createdAt: new Date(now.getTime() - 60 * 60 * 1000),
        },
        {
          userId: patrick.id,
          actorId: jordan.id,
          type: "friend_request",
          referenceId: jordan.id,
          message: "Jordan Cruz sent you a friend request",
          isRead: false,
          createdAt: new Date(now.getTime() - 20 * 60 * 1000),
        },
      ],
    });

    await prisma.loginLog.createMany({
      data: [
        { userId: patrick.id, loginTime: now },
        { userId: alex.id, loginTime: new Date(now.getTime() - 30 * 60 * 1000) },
        { userId: maya.id, loginTime: new Date(now.getTime() - 2 * 60 * 60 * 1000) },
      ],
    });

    // Save sample image into Patrick's Timeline Photos album
    const patrickAlbum = await ensureTimelineAlbum(patrick.id);
    await prisma.albumPhoto.create({
      data: {
        albumId: patrickAlbum.id,
        filePath: "/images/bluewater.jpg",
        caption: "Blue water vibes — welcome to Thinkspace!",
      },
    });
  }

  // Admin settings (migrated from admin/admin_api/settings.json)
  const defaultSettings: Array<[string, boolean]> = [
    ["push-notifications", false],
    ["email-notifications", true],
    ["auto-approve-posts", false],
    ["two-factor-auth", true],
    ["login-alerts", true],
  ];
  for (const [key, value] of defaultSettings) {
    await prisma.adminSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  const shareCount = await prisma.shareSpace.count();
  if (shareCount === 0) {
    const share1 = await prisma.shareSpace.create({
      data: {
        userId: patrick.id,
        title: "Thinkspace 2.0 Open Architecture & Roadmap",
        tagline: "How we rebuilt a classic social network with Next.js 15, SSE, and PostgreSQL",
        category: "Project",
        description:
          "Welcome to Share Space — a public ideas & project showcase where every thread behaves like its own customizable mini-website.\n\nKey highlights:\n• Share rich descriptions, images, videos, PDFs, and spreadsheet files up to 100 MB per thread.\n• Customize your Share Space icon emblem, banner gradient or photo, accent color, layout style, and typography independently from your personal profile.\n• Control visibility (Public, Only Friends, or Private), toggle comments, and enable or restrict file downloads.\n• Upvote ideas you love and discuss them in real time!",
        sections: [
          {
            id: "sec_stack",
            title: "Tech Stack",
            content:
              "• Next.js 15 App Router + React 19 + TypeScript\n• PostgreSQL 18 + Prisma ORM\n• Real-time SSE for Activity & Messages\n• shadcn/ui + Animate UI Motion primitives",
          },
          {
            id: "sec_limits",
            title: "100 MB Storage Rules",
            content:
              "Every Share Space thread supports up to 100 MB across images, videos, PDFs, spreadsheets (.xlsx, .csv, .ods), and custom branding assets. Deleting an attachment immediately frees its space in the thread.",
          },
        ],
        design: {
          accentColor: "#2b7ddb",
          surfaceStyle: "clean-light",
          backgroundColor: "#ffffff",
          layoutStyle: "showcase",
          fontStyle: "modern",
          emblemIcon: "sparkles",
          bannerPreset: "aqua-cobalt",
        },
        visibility: "public",
        allowComments: true,
        allowDownloads: true,
        showAuthor: true,
        totalBytes: 0,
        attachments: {
          create: [
            {
              kind: "image",
              filePath: "/images/bluewater.jpg",
              originalName: "bluewater-concept.jpg",
              mimeType: "image/jpeg",
              fileSize: 0,
            },
          ],
        },
      },
    });

    const share2 = await prisma.shareSpace.create({
      data: {
        userId: alex.id,
        title: "Retro-Modern UI Kit & Color Tokens",
        tagline: "Blending Y2K profile customization nostalgia with clean glassmorphism",
        category: "Design",
        description:
          "I put together a quick showcase exploring how rounded 30px cards, glowing accent presets, and interactive micro-animations can feel playful without cluttering the page.\n\nTry clicking Upvote or opening this thread's full website view to test comments and layout switching!",
        design: {
          accentColor: "#8b5cf6",
          surfaceStyle: "soft-tint",
          backgroundColor: "#faf8ff",
          layoutStyle: "editorial",
          fontStyle: "serif",
          emblemIcon: "layers",
          bannerPreset: "violet-glow",
        },
        visibility: "public",
        allowComments: true,
        allowDownloads: true,
        showAuthor: true,
        totalBytes: 0,
      },
    });

    await prisma.shareSpaceUpvote.createMany({
      data: [
        { shareSpaceId: share1.id, userId: alex.id },
        { shareSpaceId: share1.id, userId: maya.id },
        { shareSpaceId: share2.id, userId: patrick.id },
      ],
      skipDuplicates: true,
    });

    await prisma.shareSpaceComment.create({
      data: {
        shareSpaceId: share1.id,
        userId: maya.id,
        commentText: "Love how each Share Space thread has its own independent design & icon!",
      },
    });
  }

  console.log("Seed complete!");
  console.log("Demo accounts:");
  console.log("  Admin: admin@friendspace.local / admin123");
  console.log("  User:  alex@friendspace.local / password123");
  console.log("  User:  maya@friendspace.local / password123");
  console.log("  User:  jordan@friendspace.local / password123");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
