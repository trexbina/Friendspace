/**
 * Creates the admin account from ADMIN_PASSWORD (and optionally ADMIN_EMAIL).
 * Runs on every production deploy. Changing ADMIN_PASSWORD and redeploying
 * changes the admin's password, unless the admin picked one in the app.
 * Set ADMIN_PASSWORD_RESET=true to replace that one too, then remove it.
 */
import { pathToFileURL } from "url";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

export async function createAdmin(prisma) {
  const email = (process.env.ADMIN_EMAIL || "admin@friendspace.local").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    console.log("ADMIN_PASSWORD is not set, so no admin account was created.");
    return;
  }
  if (process.env.VERCEL && password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 10),
        firstname: "Patrick",
        lastname: "Bina",
        country: "Philippines",
        role: "admin",
        albums: {
          create: { title: "Timeline Photos", description: "Photos shared on your timeline." },
        },
      },
    });
    console.log(`Created admin ${email}.`);
    return;
  }
  // Anyone can register this email first, so never promote an existing user.
  if (existing.role !== "admin") {
    throw new Error(`${email} is already registered as a normal user. Set a different ADMIN_EMAIL.`);
  }
  const reset = process.env.ADMIN_PASSWORD_RESET === "true";
  if (existing.passwordChangedAt && !reset) {
    console.log(`Admin ${email} chose a password in the app, so it was kept.`);
    return;
  }
  if (await bcrypt.compare(password, existing.passwordHash)) {
    console.log(`Admin ${email} is up to date.`);
    return;
  }
  await prisma.user.update({
    where: { email },
    data: { passwordHash: await bcrypt.hash(password, 10), passwordChangedAt: null },
  });
  console.log(`Updated the password for admin ${email}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prisma = new PrismaClient();
  createAdmin(prisma)
    .catch((err) => {
      console.error("Admin setup error:", err.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
