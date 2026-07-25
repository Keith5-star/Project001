import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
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
    const body = await req.json();
    const { name, status, categoryId, allowPsdDownload, fields } = body;

    const template = await prisma.$transaction(async (tx) => {
      const updated = await tx.template.update({
        where: { id },
        data: {
          ...(name && { name }),
          ...(status && { status }),
          ...(categoryId && { categoryId }),
          ...(allowPsdDownload !== undefined && { allowPsdDownload: !!allowPsdDownload }),
        },
      });

      if (Array.isArray(fields)) {
        await tx.templateField.deleteMany({ where: { templateId: id } });
        if (fields.length > 0) {
          await tx.templateField.createMany({
            data: fields.map(
              (
                field: {
                  label: string;
                  psdLayerName: string;
                  fieldType: string;
                  required?: boolean;
                  sortOrder?: number;
                },
                idx: number
              ) => ({
                templateId: id,
                label: field.label,
                psdLayerName: field.psdLayerName,
                fieldType: field.fieldType,
                required: field.required ?? true,
                sortOrder: field.sortOrder ?? idx,
              })
            ),
          });
        }
      }

      return updated;
    });

    await logAudit(user.userId, "UPDATE", "Template", id, { name: template.name });

    const fullTemplate = await prisma.template.findUnique({
      where: { id },
      include: { fields: true, category: true },
    });

    return NextResponse.json(fullTemplate);
  } catch (err: unknown) {
    console.error("Update Template Error:", err);
    return NextResponse.json({ error: "Failed to update template" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return PATCH(req, context);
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

    const ordersCount = await prisma.order.count({
      where: { templateId: id },
    });

    if (ordersCount > 0) {
      const template = await prisma.template.update({
        where: { id },
        data: { status: "INACTIVE" },
      });
      await logAudit(user.userId, "SOFT_DELETE", "Template", id);
      return NextResponse.json({
        message: "Template is in use by orders. Marked as INACTIVE.",
        template,
      });
    }

    await prisma.template.delete({ where: { id } });
    await logAudit(user.userId, "DELETE", "Template", id);

    return NextResponse.json({ success: true, message: "Template deleted successfully" });
  } catch (err: unknown) {
    console.error("Delete Template Error:", err);
    return NextResponse.json({ error: "Failed to delete template" }, { status: 500 });
  }
}
