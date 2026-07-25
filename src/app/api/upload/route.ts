import { NextRequest, NextResponse } from "next/server";
import { storageService } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileUrl = await storageService.uploadFile(buffer, file.name);

    return NextResponse.json({ success: true, url: fileUrl });
  } catch (err: any) {
    console.error("Upload API Error:", err);
    return NextResponse.json({ error: "Failed to upload file" }, { status: 500 });
  }
}
