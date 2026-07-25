import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { containsBlockedKeywords, blocklistError } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      include: {
        _count: {
          select: { templates: true },
        },
      },
    });
    return NextResponse.json(categories);
  } catch (err: unknown) {
    console.error("Get Categories Error:", err);
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, slug, description } = await req.json();

    if (!name || !slug) {
      return NextResponse.json({ error: "Name and Slug are required" }, { status: 400 });
    }

    if (
      containsBlockedKeywords(name) ||
      containsBlockedKeywords(slug) ||
      (description && containsBlockedKeywords(description))
    ) {
      return NextResponse.json({ error: blocklistError() }, { status: 400 });
    }

    const existing = await prisma.category.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json({ error: "Category slug already exists" }, { status: 400 });
    }

    const category = await prisma.category.create({
      data: { name, slug, description },
    });

    await logAudit(user.userId, "CREATE", "Category", category.id, { name });

    return NextResponse.json(category);
  } catch (err: unknown) {
    console.error("Create Category Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
