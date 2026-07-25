import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { sendDeliveryEmail } from "@/lib/email";
import { validateSubmittedData } from "@/lib/validation";
import { enqueueRenderJob } from "@/lib/queue";

export async function GET(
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
      include: {
        user: { select: { id: true, name: true, email: true } },
        template: { select: { id: true, name: true, previewImageUrl: true, fields: true } },
        payment: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json(order);
  } catch (err: unknown) {
    console.error("Admin Get Order Error:", err);
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { status, submittedData } = body;

    const existing = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { email: true } },
        template: { include: { fields: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updateData: { status?: string; submittedData?: string } = {};

    if (submittedData) {
      const validationError = validateSubmittedData(existing.template.fields, submittedData);
      if (validationError) {
        return NextResponse.json({ error: validationError }, { status: 400 });
      }
      updateData.submittedData = JSON.stringify(submittedData);
    }

    if (status) {
      updateData.status = status;
    }

    const order = await prisma.order.update({
      where: { id },
      data: updateData,
    });

    await logAudit(user.userId, "UPDATE", "Order", id, {
      status: order.status,
      dataEdited: !!submittedData,
    });

    if (status === "DELIVERED" && existing.user.email) {
      const downloadUrl = `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/orders`;
      await sendDeliveryEmail(existing.user.email, id, downloadUrl);
    }

    return NextResponse.json(order);
  } catch (err: unknown) {
    console.error("Admin Update Order Error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
