import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, verifyPassword } from "@/lib/auth";
import { isEmail } from "@/lib/account";

const fail = (error: string, status = 400) =>
  NextResponse.json({ success: false, error }, { status });

/** Changes the email the signed-in user logs in with. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  // Each deploy looks the admin up by ADMIN_EMAIL and would create a second one.
  if (auth.user.role === "admin") return fail("The admin email can't be changed here.", 403);

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!isEmail(email) || email.length > 200) return fail("Please enter a valid email address.");

  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id: auth.user.id },
    select: { passwordHash: true },
  });
  if (!(await verifyPassword(password, passwordHash))) {
    return fail("Your current password is not correct.");
  }

  try {
    await prisma.user.update({
      where: { id: auth.user.id },
      // A reset code sent to the old address must not work any more.
      data: { email, resetCode: null, resetCodeExpiresAt: null },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return fail("An account with this email already exists.", 409);
    }
    throw err;
  }
  return NextResponse.json({ success: true, email });
}
