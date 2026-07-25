import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { enqueueRenderJob } from "@/lib/queue";
import { logAudit } from "@/lib/audit";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    await prisma.order.update({
      where: { id },
      data: { status: "PROCESSING" },
    });

    enqueueRenderJob(id);
    await logAudit(user.userId, "REGENERATE", "Order", id);

    return NextResponse.json({ success: true, message: "Regeneration job queued" });
  } catch (err: unknown) {
    console.error("Regenerate Order Error:", err);
    return NextResponse.json({ error: "Failed to regenerate order" }, { status: 500 });
  }
}
