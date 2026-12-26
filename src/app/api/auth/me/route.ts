import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { resolveAvatarUrl, resolveCoverUrl } from "@/lib/uploads";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, user: null }, { status: 401 });
  }
  return NextResponse.json({
    success: true,
    user: {
      ...user,
      avatarUrl: resolveAvatarUrl(user.profilePic),
      coverUrl: resolveCoverUrl(user.coverPhoto),
    },
  });
}
