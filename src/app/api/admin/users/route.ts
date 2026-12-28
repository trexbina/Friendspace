import { NextRequest, NextResponse } from "next/server";
import { handOverGroups } from "@/lib/groups-server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { ALLOWED_USER_STATUSES } from "@/lib/constants";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        lastSeen: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "",
      data: {
        users: users.map((u) => ({
          id: u.id,
          name: `${u.firstname} ${u.lastname}`.trim(),
          email: u.email,
          role: u.role,
          status: u.status,
          createdAt: u.createdAt.toISOString(),
          lastActive: u.lastSeen ? u.lastSeen.toISOString() : null,
        })),
      },
    });
  } catch (err) {
    console.error("Admin users GET error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load users.", data: null },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const userId = Number(body.userId);
    const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID.", data: null },
        { status: 400 }
      );
    }
    if (userId === auth.user.id) {
      return NextResponse.json(
        { success: false, message: "You cannot modify your own account status.", data: null },
        { status: 400 }
      );
    }
    if (!ALLOWED_USER_STATUSES.has(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid status value.", data: null },
        { status: 400 }
      );
    }

    await prisma.user.update({ where: { id: userId }, data: { status } });
    return NextResponse.json({
      success: true,
      message: "User status updated.",
      data: { userId, status },
    });
  } catch (err) {
    console.error("Admin users PATCH error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to update user.", data: null },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const userId = Number(req.nextUrl.searchParams.get("userId"));
    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID.", data: null },
        { status: 400 }
      );
    }
    if (userId === auth.user.id) {
      return NextResponse.json(
        { success: false, message: "You cannot delete your own account.", data: null },
        { status: 400 }
      );
    }

    await handOverGroups(userId);
    await prisma.user.delete({ where: { id: userId } });
    return NextResponse.json({
      success: true,
      message: "User deleted.",
      data: { userId },
    });
  } catch (err) {
    console.error("Admin users DELETE error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to delete user.", data: null },
      { status: 500 }
    );
  }
}
