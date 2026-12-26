import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const reports = await prisma.report.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        reporter: { select: { firstname: true, lastname: true } },
        reportedUser: { select: { firstname: true, lastname: true } },
      },
    });

    return NextResponse.json({
      success: true,
      message: "",
      data: {
        reports: reports.map((r) => ({
          id: r.id,
          reason: r.reason,
          status: r.status,
          reportedBy: `${r.reporter.firstname} ${r.reporter.lastname}`.trim(),
          reportedUser: r.reportedUser
            ? `${r.reportedUser.firstname} ${r.reportedUser.lastname}`.trim()
            : "Unknown",
          reportedPostId: r.reportedPostId,
          createdAt: r.createdAt.toISOString(),
        })),
      },
    });
  } catch (err) {
    console.error("Admin reports GET error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load reports.", data: null },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const reportId = Number(body.reportId);
    const status = body.action === "reject" ? "rejected" : "resolved";

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid report ID.", data: null },
        { status: 400 }
      );
    }

    await prisma.report.update({ where: { id: reportId }, data: { status } });
    return NextResponse.json({
      success: true,
      message: `Report marked as ${status}.`,
      data: { reportId, status },
    });
  } catch (err) {
    console.error("Admin reports PATCH error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to update report.", data: null },
      { status: 500 }
    );
  }
}
