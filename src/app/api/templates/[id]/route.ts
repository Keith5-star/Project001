import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const template = await prisma.template.findFirst({
      where: { id, status: "ACTIVE" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        fields: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    return NextResponse.json(template);
  } catch (err: unknown) {
    console.error("Public Template Detail Error:", err);
    return NextResponse.json({ error: "Failed to fetch template" }, { status: 500 });
  }
}
