import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    if (!Array.isArray(body.items)) {
      return NextResponse.json(
        { success: false, error: "Invalid bio payload." },
        { status: 400 }
      );
    }

    const sanitized = body.items
      .slice(0, 12)
      .map((item: unknown) => {
        if (!item || typeof item !== "object") return null;
        const obj = item as { label?: unknown; value?: unknown };
        const label =
          typeof obj.label === "string" && obj.label.trim()
            ? obj.label.trim().slice(0, 80)
            : "Custom Bio:";
        const value =
          typeof obj.value === "string" ? obj.value.trim().slice(0, 300) : "";
        return { label, value };
      })
      .filter((x: { label: string; value: string } | null): x is { label: string; value: string } => x !== null);

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { bio: sanitized },
    });

    return NextResponse.json({ success: true, items: sanitized });
  } catch (err) {
    console.error("Update bio error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to save bio." },
      { status: 500 }
    );
  }
}
