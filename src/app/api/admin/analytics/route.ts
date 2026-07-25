import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 1. Order counts by status
    const allOrders = await prisma.order.findMany({
      select: { status: true },
    });
    
    const counts = {
      total: allOrders.length,
      pending: 0,
      processing: 0,
      delivered: 0,
      cancelled: 0,
    };

    allOrders.forEach((o) => {
      if (o.status === "PENDING") counts.pending++;
      else if (o.status === "PROCESSING") counts.processing++;
      else if (o.status === "DELIVERED" || o.status === "APPROVED") counts.delivered++;
      else if (o.status === "CANCELLED") counts.cancelled++;
    });

    // 2. Revenue sums
    const succeededPayments = await prisma.payment.findMany({
      where: { status: "SUCCEEDED" },
      select: { amount: true },
    });

    const revenue = succeededPayments.reduce((acc, curr) => acc + curr.amount, 0);

    // 3. Most-used templates
    const ordersByTemplate = await prisma.order.groupBy({
      by: ["templateId"],
      _count: {
        id: true,
      },
    });

    // Load templates info to join names
    const templates = await prisma.template.findMany({
      select: { id: true, name: true },
    });

    const popularTemplates = ordersByTemplate.map((item) => {
      const template = templates.find((t) => t.id === item.templateId);
      return {
        name: template ? template.name : "Unknown Template",
        count: item._count.id,
      };
    }).sort((a, b) => b.count - a.count).slice(0, 5);

    return NextResponse.json({
      counts,
      revenue,
      popularTemplates,
    });
  } catch (err: any) {
    console.error("Analytics API Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
