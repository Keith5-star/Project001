import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { containsBlockedKeywords, blocklistError, validateSubmittedData } from "@/lib/validation";
import { rateLimit } from "@/lib/rateLimit";
import { renderPsd, generatePng } from "@/lib/psdEngine";
import { storageService } from "@/lib/storage";
import path from "path";
import fs from "fs/promises";

export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orders = await prisma.order.findMany({
      where: { userId: user.userId },
      include: {
        template: {
          select: { name: true, previewImageUrl: true },
        },
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(orders);
  } catch (err: unknown) {
    console.error("Get Orders Error:", err);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = rateLimit(`preview:${user.userId}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Retry in ${limit.retryAfter}s.` },
        { status: 429 }
      );
    }

    const { templateId, submittedData } = await req.json();

    if (!templateId || !submittedData) {
      return NextResponse.json({ error: "Missing templateId or submittedData" }, { status: 400 });
    }

    const template = await prisma.template.findUnique({
      where: { id: templateId },
      include: { fields: true },
    });

    if (!template || template.status !== "ACTIVE") {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const validationError = validateSubmittedData(template.fields, submittedData);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    let previewUrl: string | null = null;
    try {
      const psdPath = path.join(process.cwd(), "public", template.psdFileUrl);
      const psdBuffer = await fs.readFile(psdPath);

      const canvas = await renderPsd(psdBuffer, submittedData, true);
      const pngBuffer = await generatePng(canvas);
      previewUrl = await storageService.uploadFile(
        pngBuffer,
        `preview_${templateId}_${Date.now()}.png`,
        "image/png"
      );
    } catch (renderErr: unknown) {
      console.error("Failed to generate watermarked preview:", renderErr);
      const message = renderErr instanceof Error ? renderErr.message : "Render failed";
      return NextResponse.json({ error: `Render failed: ${message}` }, { status: 500 });
    }

    const order = await prisma.order.create({
      data: {
        userId: user.userId,
        templateId,
        submittedData: JSON.stringify(submittedData),
        status: "PENDING",
        generatedPngUrl: previewUrl,
      },
    });

    return NextResponse.json({ success: true, order });
  } catch (err: unknown) {
    console.error("Create Order Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
