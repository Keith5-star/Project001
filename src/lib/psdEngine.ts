import { readPsd, initializeCanvas } from "ag-psd";
import { createCanvas, Image, loadImage } from "canvas";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import path from "path";
import fs from "fs/promises";

// Initialize ag-psd with node-canvas
initializeCanvas(createCanvas as unknown as (width: number, height: number) => HTMLCanvasElement, Image as unknown as typeof globalThis.Image);

export interface PSDFieldDefinition {
  name: string;
  type: "TEXT" | "IMAGE_UPLOAD";
  textDefault?: string;
  bounds: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
}

/**
 * Inspects a PSD file buffer and returns all editable layers.
 * A layer is editable if it's a text layer or specifically named image layer.
 */
export async function inspectPsdLayers(psdBuffer: Buffer): Promise<PSDFieldDefinition[]> {
  const psd = readPsd(psdBuffer, { skipThumbnail: true });
  const fields: PSDFieldDefinition[] = [];

  function traverse(layers: any[]) {
    for (const layer of layers) {
      if (layer.children) {
        traverse(layer.children);
      } else {
        const name = layer.name || "";
        const width = (layer.right ?? 0) - (layer.left ?? 0);
        const height = (layer.bottom ?? 0) - (layer.top ?? 0);

        if (layer.text) {
          fields.push({
            name,
            type: "TEXT",
            textDefault: layer.text.text,
            bounds: {
              top: layer.top ?? 0,
              left: layer.left ?? 0,
              width,
              height,
            },
          });
        } else if (name.toUpperCase().includes("IMAGE") || name.toUpperCase().includes("LOGO") || name.toUpperCase().includes("PHOTO")) {
          // If layer name contains key terms, treat as editable image
          fields.push({
            name,
            type: "IMAGE_UPLOAD",
            bounds: {
              top: layer.top ?? 0,
              left: layer.left ?? 0,
              width,
              height,
            },
          });
        }
      }
    }
  }

  if (psd.children) {
    traverse(psd.children);
  }

  return fields;
}

/**
 * Renders the customized PSD to a Canvas, compositing text and images.
 */
export async function renderPsd(
  psdBuffer: Buffer,
  fieldValues: Record<string, string>,
  watermark = false
): Promise<any> {
  const psd = readPsd(psdBuffer, { skipThumbnail: true });
  const width = psd.width ?? 800;
  const height = psd.height ?? 600;

  // Create the main rendering canvas
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // Fill background with white by default
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Helper to load images safely (both local paths and remote URLs)
  async function resolveImage(val: string): Promise<any> {
    try {
      if (val.startsWith("/uploads/")) {
        const absPath = path.join(process.cwd(), "public", val);
        const buf = await fs.readFile(absPath);
        return await loadImage(buf);
      }
      return await loadImage(val);
    } catch (e) {
      console.error(`Failed to load image: ${val}`, e);
      return null;
    }
  }

  // Recursive composition function (bottom-to-top rendering)
  async function compositeLayers(layers: any[]) {
    // In PSD, top layers are at index 0, so render in reverse order (bottom-to-top)
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];

      if (layer.hidden) continue;

      if (layer.children) {
        await compositeLayers(layer.children);
        continue;
      }

      const layerName = layer.name || "";
      const hasCustomValue = layerName in fieldValues;
      const customValue = fieldValues[layerName];

      const lWidth = (layer.right ?? 0) - (layer.left ?? 0);
      const lHeight = (layer.bottom ?? 0) - (layer.top ?? 0);
      const lLeft = layer.left ?? 0;
      const lTop = layer.top ?? 0;

      // Set global layer opacity
      const originalAlpha = ctx.globalAlpha;
      ctx.globalAlpha = layer.opacity !== undefined ? layer.opacity : 1.0;

      if (layer.text && hasCustomValue) {
        // RENDER CUSTOMIZED TEXT LAYER
        const textData = layer.text;
        const fontName = textData.style?.font?.name || "sans-serif";
        const fontSize = textData.style?.fontSize || lHeight * 0.8;
        
        // Resolve font color
        let colorStr = "#000000";
        const color = textData.style?.fillColor;
        if (color && "r" in color) {
          colorStr = `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a !== undefined ? color.a / 255 : 1})`;
        }

        ctx.font = `${fontSize}px "${fontName}", "Inter", "Arial", sans-serif`;
        ctx.fillStyle = colorStr;
        ctx.textBaseline = "middle";

        // Resolve text justification / alignment
        const justification = textData.paragraphStyle?.justification || "left";
        let drawX = lLeft;
        if (justification === "center") {
          drawX = lLeft + lWidth / 2;
          ctx.textAlign = "center";
        } else if (justification === "right" || justification === "justify-right") {
          drawX = lLeft + lWidth;
          ctx.textAlign = "right";
        } else {
          ctx.textAlign = "left";
        }

        const drawY = lTop + lHeight / 2;
        ctx.fillText(customValue, drawX, drawY);

      } else if (hasCustomValue && (layerName.toUpperCase().includes("IMAGE") || layerName.toUpperCase().includes("LOGO") || layerName.toUpperCase().includes("PHOTO"))) {
        // RENDER CUSTOMIZED IMAGE LAYER
        if (customValue) {
          const img = await resolveImage(customValue);
          if (img) {
            ctx.save();
            // Clip to layer bounding box
            ctx.beginPath();
            ctx.rect(lLeft, lTop, lWidth, lHeight);
            ctx.clip();

            // Cover scale & center crop
            const scale = Math.max(lWidth / img.width, lHeight / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            const x = lLeft + (lWidth - w) / 2;
            const y = lTop + (lHeight - h) / 2;

            ctx.drawImage(img, x, y, w, h);
            ctx.restore();
          }
        }
      } else if (layer.canvas) {
        // RENDER ORIGINAL RASTER LAYER
        ctx.drawImage(layer.canvas, lLeft, lTop);
      }

      // Restore opacity
      ctx.globalAlpha = originalAlpha;
    }
  }

  if (psd.children) {
    await compositeLayers(psd.children);
  }

  // Draw Watermark if preview mode is requested
  if (watermark) {
    ctx.save();
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = "#ff0000";
    ctx.font = `bold ${Math.floor(height * 0.07)}px "Inter", "Arial", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Draw multiple diagonal lines of watermark text
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-Math.PI / 6);
    
    ctx.fillText("PREVIEW - NOT FOR PRINT", 0, -height * 0.2);
    ctx.fillText("PREVIEW - NOT FOR PRINT", 0, 0);
    ctx.fillText("PREVIEW - NOT FOR PRINT", 0, height * 0.2);
    ctx.restore();
  }

  return canvas;
}

/**
 * Generates PNG buffer.
 */
export async function generatePng(canvas: any): Promise<Buffer> {
  const buffer = canvas.toBuffer("image/png");
  return buffer;
}

/**
 * Generates high-res JPG buffer using sharp.
 */
export async function generateJpg(canvas: any): Promise<Buffer> {
  const pngBuffer = canvas.toBuffer("image/png");
  return sharp(pngBuffer).jpeg({ quality: 90 }).toBuffer();
}

/**
 * Generates PDF containing the canvas rendering.
 */
export async function generatePdf(canvas: any): Promise<Buffer> {
  const pngBuffer = canvas.toBuffer("image/png");
  
  const pdfDoc = await PDFDocument.create();
  const pngImage = await pdfDoc.embedPng(pngBuffer);

  // Match PDF page size to image dimensions (1 pixel = 1 PDF point by default here)
  const page = pdfDoc.addPage([canvas.width, canvas.height]);
  page.drawImage(pngImage, {
    x: 0,
    y: 0,
    width: canvas.width,
    height: canvas.height,
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
