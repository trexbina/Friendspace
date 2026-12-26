import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "fs_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production") {
    // A known secret would let anyone sign in as any user, including admins.
    if (!secret || secret.length < 32 || secret.startsWith("change-this")) {
      throw new Error("Set JWT_SECRET to a random value of at least 32 characters.");
    }
  }
  return new TextEncoder().encode(secret || "local-development-only");
}

export interface SessionUser {
  id: number;
  email: string;
  firstname: string;
  lastname: string;
  fullName: string;
  gender: string | null;
  birthdate: string | null;
  country: string | null;
  role: string;
  status: string;
  profilePic: string | null;
  coverPhoto: string | null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** The fields to store when a user picks a new password. */
export async function newPasswordData(password: string) {
  return {
    passwordHash: await hashPassword(password),
    passwordChangedAt: new Date(),
    resetCode: null,
    resetCodeExpiresAt: null,
    // AI links work without signing in, so they stop too.
    aiConnections: { deleteMany: {} },
  };
}

export async function createSessionToken(
  payload: { userId: number; email: string; role: string },
  rememberMe = false
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(rememberMe ? "30d" : "7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{
  userId: number;
  email: string;
  role: string;
  issuedAt: number;
  rememberMe: boolean;
} | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.userId !== "number" || typeof payload.email !== "string") {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      role: typeof payload.role === "string" ? payload.role : "user",
      issuedAt: payload.iat ?? 0,
      rememberMe: (payload.exp ?? 0) - (payload.iat ?? 0) > 7 * 24 * 60 * 60,
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
  rememberMe = false
) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const verified = await verifySessionToken(token);
  if (!verified) return null;

  try {
    const user = await prisma.user.findUnique({
      where: { id: verified.userId },
      select: {
        id: true,
        email: true,
        firstname: true,
        lastname: true,
        gender: true,
        birthdate: true,
        country: true,
        role: true,
        status: true,
        profilePic: true,
        coverPhoto: true,
        passwordChangedAt: true,
      },
    });
    if (!user || user.status !== "active") return null;
    // Changing the password signs out every device that signed in before it.
    if (
      user.passwordChangedAt &&
      verified.issuedAt < Math.floor(user.passwordChangedAt.getTime() / 1000)
    ) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      firstname: user.firstname,
      lastname: user.lastname,
      fullName: `${user.firstname} ${user.lastname}`.trim(),
      gender: user.gender,
      birthdate: user.birthdate ? user.birthdate.toISOString().slice(0, 10) : null,
      country: user.country,
      role: user.role,
      status: user.status,
      profilePic: user.profilePic,
      coverPhoto: user.coverPhoto,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { success: false, message: "Unauthorized", data: null },
        { status: 401 }
      ),
    };
  }
  if (user.role !== "admin") {
    return {
      error: NextResponse.json(
        { success: false, message: "Forbidden: admin access required", data: null },
        { status: 403 }
      ),
    };
  }
  return { user };
}
