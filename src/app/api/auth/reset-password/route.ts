import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!email || !code || newPassword.length < 6) {
      return NextResponse.json(
        {
          success: false,
          error: "Email, reset code, and a password of at least 6 characters are required.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, resetCode: true, resetCodeExpiresAt: true },
    });

    if (!user || !user.resetCode || user.resetCode !== code) {
      return NextResponse.json(
        { success: false, error: "Invalid email or reset code." },
        { status: 400 }
      );
    }

    if (user.resetCodeExpiresAt && user.resetCodeExpiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { success: false, error: "Reset code has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, resetCode: null, resetCodeExpiresAt: null },
    });

    return NextResponse.json({
      success: true,
      message: "Password updated successfully. You can now log in.",
    });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to reset password." },
      { status: 500 }
    );
  }
}
