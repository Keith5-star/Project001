"use client";

import { useRef, useState, useEffect } from "react";

interface ImageCropperProps {
  file: File;
  onCrop: (croppedBlob: Blob) => void;
  onCancel: () => void;
}

export default function ImageCropper({ file, onCrop, onCancel }: ImageCropperProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);

  const drawPreview = (img: HTMLImageElement, s: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 280;
    canvas.width = size;
    canvas.height = size;

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, size, size);

    const imgScale = Math.max(size / img.width, size / img.height) * s;
    const w = img.width * imgScale;
    const h = img.height * imgScale;
    const x = (size - w) / 2;
    const y = (size - h) / 2;

    ctx.drawImage(img, x, y, w, h);
  };

  useEffect(() => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      imageRef.current = img;
      drawPreview(img, 1);
      setReady(true);
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (imageRef.current && ready) {
      drawPreview(imageRef.current, scale);
    }
  }, [scale, ready]);

  const handleCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.toBlob(
      (blob) => {
        if (blob) onCrop(blob);
      },
      "image/jpeg",
      0.92
    );
  };

  if (!ready) {
    return (
      <div className="fixed inset-0 bg-slate-950/90 z-50 flex items-center justify-center">
        <div className="text-white text-sm">Loading image...</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-950/90 z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl">
        <h3 className="text-lg font-bold text-white mb-4">Crop Image</h3>
        <div className="flex justify-center mb-4">
          <canvas ref={canvasRef} className="rounded-xl border border-white/10" />
        </div>
        <div className="mb-4">
          <label className="text-xs text-slate-400 uppercase tracking-wider">Zoom</label>
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.1"
            value={scale}
            onChange={(e) => setScale(parseFloat(e.target.value))}
            className="w-full mt-1"
          />
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-white/10 border border-white/10 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-white/15 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCrop}
            className="flex-1 bg-purple-600 hover:bg-purple-500 text-white py-2.5 rounded-xl text-sm font-semibold transition"
          >
            Apply Crop
          </button>
        </div>
      </div>
    </div>
  );
}
