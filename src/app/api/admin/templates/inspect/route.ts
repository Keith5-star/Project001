import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { storageService } from "@/lib/storage";
import { inspectPsdLayers, renderPsd, generatePng } from "@/lib/psdEngine";
import { containsBlockedKeywords, blocklistError } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const name = formData.get("name") as string | null;

    if (!file) {
      return NextResponse.json({ error: "PSD file is required" }, { status: 400 });
    }

    if (containsBlockedKeywords(file.name) || (name && containsBlockedKeywords(name))) {
      return NextResponse.json({ error: blocklistError() }, { status: 400 });
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const psdFileUrl = await storageService.uploadFile(fileBuffer, file.name);
    const layers = await inspectPsdLayers(fileBuffer);

    let previewImageUrl: string | null = null;
    try {
      const canvas = await renderPsd(fileBuffer, {}, false);
      const thumbnailBuffer = await generatePng(canvas);
      previewImageUrl = await storageService.uploadFile(
        thumbnailBuffer,
        `inspect_${file.name.replace(".psd", "")}.png`,
        "image/png"
      );
    } catch (renderErr) {
      console.error("Failed to generate inspect preview:", renderErr);
    }

    return NextResponse.json({
      psdFileUrl,
      previewImageUrl,
      layers: layers.map((layer, idx) => ({
        psdLayerName: layer.name,
        label: layer.name.replace(/_TEXT|_IMG|_UPLOAD/gi, "").replace(/_/g, " "),
        fieldType: layer.type === "IMAGE_UPLOAD" ? "IMAGE_UPLOAD" : "TEXT",
        required: true,
        sortOrder: idx,
        textDefault: layer.textDefault,
      })),
    });
  } catch (err: unknown) {
    console.error("Template Inspect Error:", err);
    const message = err instanceof Error ? err.message : "Failed to inspect PSD";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
