import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { storageService } from "@/lib/storage";
import { inspectPsdLayers, renderPsd, generatePng } from "@/lib/psdEngine";
import { containsBlockedKeywords, blocklistError } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    const templates = await prisma.template.findMany({
      include: {
        category: true,
        fields: true,
      },
    });
    return NextResponse.json(templates);
  } catch (err: unknown) {
    console.error("Get Templates Error:", err);
    return NextResponse.json({ error: "Failed to fetch templates" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await req.json();
      const { name, categoryId, psdFileUrl, previewImageUrl, allowPsdDownload, fields } = body;

      if (!name || !categoryId || !psdFileUrl) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
      }

      if (containsBlockedKeywords(name)) {
        return NextResponse.json({ error: blocklistError() }, { status: 400 });
      }

      const category = await prisma.category.findUnique({ where: { id: categoryId } });
      if (!category) {
        return NextResponse.json({ error: "Category not found" }, { status: 400 });
      }
      if (containsBlockedKeywords(category.name)) {
        return NextResponse.json({ error: "Target category is blocked." }, { status: 400 });
      }

      const template = await prisma.$transaction(async (tx) => {
        const t = await tx.template.create({
          data: {
            name,
            categoryId,
            psdFileUrl,
            previewImageUrl: previewImageUrl || null,
            status: "ACTIVE",
            allowPsdDownload: !!allowPsdDownload,
          },
        });

        if (Array.isArray(fields) && fields.length > 0) {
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
                templateId: t.id,
                label: field.label,
                psdLayerName: field.psdLayerName,
                fieldType: field.fieldType,
                required: field.required ?? true,
                sortOrder: field.sortOrder ?? idx,
              })
            ),
          });
        }

        return t;
      });

      await logAudit(user.userId, "CREATE", "Template", template.id, { name });

      const fullTemplate = await prisma.template.findUnique({
        where: { id: template.id },
        include: { fields: true, category: true },
      });

      return NextResponse.json(fullTemplate);
    }

    const formData = await req.formData();
    const name = formData.get("name") as string;
    const categoryId = formData.get("categoryId") as string;
    const file = formData.get("file") as File;

    if (!name || !categoryId || !file) {
      return NextResponse.json({ error: "Missing required form fields" }, { status: 400 });
    }

    if (containsBlockedKeywords(name) || containsBlockedKeywords(file.name)) {
      return NextResponse.json({ error: blocklistError() }, { status: 400 });
    }

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 400 });
    }
    if (containsBlockedKeywords(category.name)) {
      return NextResponse.json({ error: "Target category is blocked." }, { status: 400 });
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const psdFileUrl = await storageService.uploadFile(fileBuffer, file.name);

    let previewImageUrl: string | null = null;
    try {
      const canvas = await renderPsd(fileBuffer, {}, false);
      const thumbnailBuffer = await generatePng(canvas);
      previewImageUrl = await storageService.uploadFile(
        thumbnailBuffer,
        `thumbnail_${file.name.replace(".psd", "")}.png`,
        "image/png"
      );
    } catch (renderErr) {
      console.error("Failed to generate template preview thumbnail:", renderErr);
    }

    const inspectedFields = await inspectPsdLayers(fileBuffer);

    const template = await prisma.$transaction(async (tx) => {
      const t = await tx.template.create({
        data: {
          name,
          categoryId,
          psdFileUrl,
          previewImageUrl,
          status: "ACTIVE",
        },
      });

      if (inspectedFields.length > 0) {
        await tx.templateField.createMany({
          data: inspectedFields.map((field, idx) => ({
            templateId: t.id,
            label: field.name.replace(/_TEXT|_IMG|_UPLOAD/gi, "").replace(/_/g, " "),
            psdLayerName: field.name,
            fieldType: field.type,
            required: true,
            sortOrder: idx,
          })),
        });
      }

      return t;
    });

    await logAudit(user.userId, "CREATE", "Template", template.id, { name });

    const fullTemplate = await prisma.template.findUnique({
      where: { id: template.id },
      include: { fields: true },
    });

    return NextResponse.json(fullTemplate);
  } catch (err: unknown) {
    console.error("Template Upload Error:", err);
    const message = err instanceof Error ? err.message : "Failed to process template upload";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
