import { prisma } from "./db";
import { storageService } from "./storage";
import { renderPsd, generatePng, generateJpg, generatePdf } from "./psdEngine";
import path from "path";
import fs from "fs/promises";
import { readPsd, writePsd } from "ag-psd";
import { createCanvas, Image } from "canvas";

const jobQueue: string[] = [];
let processing = false;

async function processQueue() {
  if (processing || jobQueue.length === 0) return;
  processing = true;

  while (jobQueue.length > 0) {
    const orderId = jobQueue.shift();
    if (!orderId) continue;

    try {
      console.log(`[Queue] Starting render job for Order #${orderId}`);
      await runRenderJob(orderId);
      console.log(`[Queue] Render job for Order #${orderId} completed successfully.`);
    } catch (err) {
      console.error(`[Queue] Render job for Order #${orderId} failed:`, err);
    }
  }

  processing = false;
}

export function enqueueRenderJob(orderId: string) {
  jobQueue.push(orderId);
  processQueue().catch((err) => console.error("[Queue] Error processing queue:", err));
}

async function runRenderJob(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { template: true },
  });

  if (!order) {
    throw new Error(`Order #${orderId} not found`);
  }

  const submittedData = JSON.parse(order.submittedData) as Record<string, string>;

  await prisma.order.update({
    where: { id: orderId },
    data: { status: "PROCESSING" },
  });

  try {
    const psdPath = path.join(process.cwd(), "public", order.template.psdFileUrl);
    const psdBuffer = await fs.readFile(psdPath);

    const canvas = await renderPsd(psdBuffer, submittedData, false);

    const pngBuffer = await generatePng(canvas);
    const jpgBuffer = await generateJpg(canvas);
    const pdfBuffer = await generatePdf(canvas);

    const pngUrl = await storageService.uploadFile(pngBuffer, `order_${orderId}.png`, "image/png");
    const jpgUrl = await storageService.uploadFile(jpgBuffer, `order_${orderId}.jpg`, "image/jpeg");
    const pdfUrl = await storageService.uploadFile(pdfBuffer, `order_${orderId}.pdf`, "application/pdf");

    let psdUrl: string | null = null;

    if (order.template.allowPsdDownload) {
      try {
        const psd = readPsd(psdBuffer, { skipThumbnail: true });

        const updateLayers = async (layers: Array<Record<string, unknown>>) => {
          for (const layer of layers) {
            if (layer.children) {
              await updateLayers(layer.children as Array<Record<string, unknown>>);
            } else {
              const layerName = (layer.name as string) || "";
              const hasCustomValue = layerName in submittedData;
              const customValue = submittedData[layerName];

              if (layer.text && hasCustomValue) {
                (layer.text as { text: string }).text = customValue;
              } else if (
                hasCustomValue &&
                (layerName.toUpperCase().includes("IMAGE") ||
                  layerName.toUpperCase().includes("LOGO") ||
                  layerName.toUpperCase().includes("PHOTO"))
              ) {
                if (customValue) {
                  try {
                    const absPath = path.join(process.cwd(), "public", customValue);
                    const buf = await fs.readFile(absPath);
                    const img = new Image();
                    img.src = buf;

                    const lWidth = ((layer.right as number) ?? 0) - ((layer.left as number) ?? 0);
                    const lHeight = ((layer.bottom as number) ?? 0) - ((layer.top as number) ?? 0);
                    const layerCanvas = createCanvas(lWidth, lHeight);
                    const lCtx = layerCanvas.getContext("2d");

                    const scale = Math.max(lWidth / img.width, lHeight / img.height);
                    const w = img.width * scale;
                    const h = img.height * scale;
                    lCtx.drawImage(img, (lWidth - w) / 2, (lHeight - h) / 2, w, h);

                    layer.canvas = layerCanvas;
                  } catch (err) {
                    console.error(`Failed to modify PSD layer image: ${layerName}`, err);
                  }
                }
              }
            }
          }
        };

        if (psd.children) {
          await updateLayers(psd.children as Array<Record<string, unknown>>);
        }

        const modifiedPsdBuffer = Buffer.from(writePsd(psd));
        psdUrl = await storageService.uploadFile(
          modifiedPsdBuffer,
          `order_${orderId}.psd`,
          "application/octet-stream"
        );
      } catch (psdErr) {
        console.error("[Queue] Warning: Failed to generate modified editable PSD binary:", psdErr);
      }
    }

    await prisma.order.update({
      where: { id: orderId },
      data: {
        status: "DELIVERED",
        generatedPngUrl: pngUrl,
        generatedJpgUrl: jpgUrl,
        generatedPdfUrl: pdfUrl,
        generatedPsdUrl: psdUrl,
      },
    });
  } catch (err: unknown) {
    console.error("[Queue] Failed to process design customization:", err);
    const message = err instanceof Error ? err.message : "Unknown rendering engine error";
    await prisma.order.update({
      where: { id: orderId },
      data: {
        status: "CANCELLED",
        submittedData: JSON.stringify({
          ...submittedData,
          _error: message,
        }),
      },
    });
    throw err;
  }
}
