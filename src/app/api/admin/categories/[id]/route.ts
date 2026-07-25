import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { containsBlockedKeywords, blocklistError } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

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
    const { name, slug, description } = await req.json();

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    if (
      (name && containsBlockedKeywords(name)) ||
      (slug && containsBlockedKeywords(slug)) ||
      (description && containsBlockedKeywords(description))
    ) {
      return NextResponse.json({ error: blocklistError() }, { status: 400 });
    }

    if (slug && slug !== existing.slug) {
      const slugTaken = await prisma.category.findUnique({ where: { slug } });
      if (slugTaken) {
        return NextResponse.json({ error: "Category slug already exists" }, { status: 400 });
      }
    }

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(slug && { slug }),
        ...(description !== undefined && { description }),
      },
    });

    await logAudit(user.userId, "UPDATE", "Category", id, { name: category.name });

    return NextResponse.json(category);
  } catch (err: unknown) {
    console.error("Update Category Error:", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const templateCount = await prisma.template.count({ where: { categoryId: id } });
    if (templateCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete category with existing templates. Remove templates first." },
        { status: 400 }
      );
    }

    await prisma.category.delete({ where: { id } });
    await logAudit(user.userId, "DELETE", "Category", id);

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error("Delete Category Error:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
