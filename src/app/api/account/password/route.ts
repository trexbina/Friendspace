import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  attachSessionCookie,
  createSessionToken,
  newPasswordData,
  requireAuth,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";
import { passwordProblem } from "@/lib/account";

const fail = (error: string) => NextResponse.json({ success: false, error }, { status: 400 });

/** Changes the signed-in user's password and signs out their other devices. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const current = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const next = typeof body?.newPassword === "string" ? body.newPassword : "";

  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id: auth.user.id },
    select: { passwordHash: true },
  });
  if (!(await verifyPassword(current, passwordHash))) {
    return fail("Your current password is not correct.");
  }
  const problem = passwordProblem(next);
  if (problem) return fail(problem);
  if (next === current) return fail("Choose a password you are not using now.");

  await prisma.user.update({ where: { id: auth.user.id }, data: await newPasswordData(next) });

  // A fresh sign-in keeps this device in.
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const rememberMe = token ? (await verifySessionToken(token))?.rememberMe ?? false : false;
  const res = NextResponse.json({ success: true });
  attachSessionCookie(
    res,
    await createSessionToken(
      { userId: auth.user.id, email: auth.user.email, role: auth.user.role },
      rememberMe
    ),
    rememberMe
  );
  return res;
}
