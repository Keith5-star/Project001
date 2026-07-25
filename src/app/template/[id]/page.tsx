"use client";

import { useEffect, useState, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";

interface Field {
  id: string;
  label: string;
  psdLayerName: string;
  fieldType: "TEXT" | "DATE" | "IMAGE_UPLOAD";
  required: boolean;
  sortOrder: number;
}

interface Template {
  id: string;
  name: string;
  categoryId: string;
  previewImageUrl: string | null;
  fields: Field[];
}

function buildInitialFormData(fields: Field[]): Record<string, string> {
  const data: Record<string, string> = {};
  fields.forEach((f) => {
    if (f.fieldType === "TEXT" || f.fieldType === "DATE") {
      data[f.psdLayerName] = "";
    }
  });
  return data;
}

export default function TemplateCustomizerPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const router = useRouter();

  const [template, setTemplate] = useState<Template | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<Record<string, boolean>>({});

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [generatingPreview, setGeneratingPreview] = useState(false);
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);

  const [checkoutMethod, setCheckoutMethod] = useState("MOCK");
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"editor" | "preview">("editor");

  useEffect(() => {
    async function fetchTemplate() {
      try {
        const res = await fetch(`/api/templates/${params.id}`);
        if (!res.ok) {
          setError("Template not found");
          return;
        }
        const found = await res.json();

        setTemplate(found);
        setFormData(buildInitialFormData(found.fields));
        setPreviewUrl(found.previewImageUrl);
      } catch {
        setError("Failed to load template data");
      } finally {
        setLoading(false);
      }
    }
    fetchTemplate();
  }, [params.id]);

  const handleFieldChange = (layerName: string, value: string) => {
    setFormData((prev) => ({ ...prev, [layerName]: value }));
  };

  const handleReset = useCallback(() => {
    if (!template) return;
    setFormData(buildInitialFormData(template.fields));
    setPreviewUrl(template.previewImageUrl);
    setCurrentOrderId(null);
    setError("");
    setActiveTab("editor");
  }, [template]);

  const handleImageUpload = async (layerName: string, file: File) => {
    setUploading((prev) => ({ ...prev, [layerName]: true }));
    setError("");

    try {
      const data = new FormData();
      data.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: data,
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to upload image");

      handleFieldChange(layerName, resData.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading((prev) => ({ ...prev, [layerName]: false }));
    }
  };

  const handleGeneratePreview = async () => {
    setGeneratingPreview(true);
    setError("");

    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meRes.ok || !meData.authenticated) {
        router.push(`/login?redirect=/template/${params.id}`);
        return;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: params.id,
          submittedData: formData,
        }),
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to generate preview");

      setPreviewUrl(resData.order.generatedPngUrl);
      setCurrentOrderId(resData.order.id);
      setActiveTab("preview");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Preview failed");
    } finally {
      setGeneratingPreview(false);
    }
  };

  const handleCheckout = async () => {
    if (!currentOrderId) {
      setError("Please generate a preview first before checkout.");
      return;
    }

    setCheckingOut(true);
    setError("");

    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: currentOrderId,
          method: checkoutMethod,
        }),
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to initiate payment");

      router.push(resData.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setCheckingOut(false);
    }
  };

  const sortedFields = template?.fields.slice().sort((a, b) => a.sortOrder - b.sortOrder) ?? [];

  const formPanel = (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Form Fields</h2>
          <p className="text-xs text-slate-400 mt-0.5">Fill in the fields to customize this template.</p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 px-3 py-2 rounded-lg border border-white/10 transition"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/40 text-red-200 text-xs px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="space-y-5">
        {sortedFields.map((field) => (
          <div key={field.id}>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              {field.label} {field.required && <span className="text-red-400">*</span>}
            </label>

            {field.fieldType === "TEXT" && (
              <input
                type="text"
                value={formData[field.psdLayerName] || ""}
                onChange={(e) => handleFieldChange(field.psdLayerName, e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-lime-400/50 transition"
                placeholder={`Enter ${field.label.toLowerCase()}`}
                required={field.required}
              />
            )}

            {field.fieldType === "DATE" && (
              <input
                type="date"
                value={formData[field.psdLayerName] || ""}
                onChange={(e) => handleFieldChange(field.psdLayerName, e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-lime-400/50 transition"
                required={field.required}
              />
            )}

            {field.fieldType === "IMAGE_UPLOAD" && (
              <div className="space-y-3">
                {formData[field.psdLayerName] && (
                  <div className="relative w-28 h-28 border border-white/10 rounded-xl overflow-hidden bg-slate-950">
                    <img
                      src={formData[field.psdLayerName]}
                      alt="Uploaded preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleFieldChange(field.psdLayerName, "")}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 text-xs hover:bg-red-400 transition"
                      title="Remove image"
                    >
                      ✕
                    </button>
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageUpload(field.psdLayerName, file);
                  }}
                  disabled={uploading[field.psdLayerName]}
                  className="block w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-lime-400/20 file:text-lime-300 hover:file:bg-lime-400/30 file:cursor-pointer transition"
                />
                {uploading[field.psdLayerName] && (
                  <p className="text-xs text-lime-400 animate-pulse">Uploading...</p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <button
        onClick={handleGeneratePreview}
        disabled={generatingPreview || checkingOut}
        className="w-full bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold py-3.5 rounded-xl transition"
      >
        {generatingPreview ? "Generating Preview..." : "Generate Preview"}
      </button>

      {currentOrderId && (
        <div className="border-t border-white/5 pt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Payment Method
            </label>
            <select
              value={checkoutMethod}
              onChange={(e) => setCheckoutMethod(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-lime-400/50 transition"
            >
              <option value="MOCK" className="text-slate-900">Sandbox Mock</option>
              <option value="CARD" className="text-slate-900">Stripe (Card)</option>
              <option value="MOBILE_MONEY" className="text-slate-900">Mobile Money</option>
              <option value="CRYPTO" className="text-slate-900">Cryptocurrency</option>
            </select>
          </div>

          <button
            onClick={handleCheckout}
            disabled={checkingOut}
            className="w-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-bold py-4 rounded-xl transition"
          >
            {checkingOut ? "Initiating Checkout..." : "Checkout & Download ($10.00)"}
          </button>
        </div>
      )}
    </div>
  );

  const previewPanel = (
    <div className="flex flex-col gap-6">
      <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 flex flex-col items-center justify-center min-h-[400px] relative overflow-hidden">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Template preview"
            className="w-full max-h-[600px] object-contain rounded-lg"
          />
        ) : (
          <p className="text-slate-500 text-sm">Generate a preview to see your document here.</p>
        )}

        {generatingPreview && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-lime-400 mb-4" />
            <p className="text-sm font-semibold text-slate-200">Compositing PSD layers...</p>
          </div>
        )}
      </div>

      <div className="bg-slate-900/40 border border-white/5 rounded-xl p-4 text-xs text-slate-400">
        Previews contain a watermark. High-res files without watermark are available after payment.
      </div>

      {!currentOrderId && (
        <button
          onClick={handleGeneratePreview}
          disabled={generatingPreview}
          className="w-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-bold py-3.5 rounded-xl transition lg:hidden"
        >
          {generatingPreview ? "Generating..." : "Generate Preview"}
        </button>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-lime-400 mr-3" />
        Loading template editor...
      </div>
    );
  }

  if (error && !template) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white p-4">
        <h2 className="text-xl font-bold text-red-400 mb-4">{error}</h2>
        <Link href="/all-tools" className="text-lime-400 font-semibold hover:underline">
          Back to All Tools
        </Link>
      </div>
    );
  }

  if (!template) return null;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <SiteHeader />

      <div className="border-b border-white/5 bg-slate-900/40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-lg font-extrabold">{template.name}</h1>
          <div className="flex rounded-xl bg-slate-900 border border-white/10 p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab("editor")}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === "editor"
                  ? "bg-lime-400 text-slate-950"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === "preview"
                  ? "bg-lime-400 text-slate-950"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Preview
            </button>
          </div>
        </div>
      </div>

      <main className="flex-grow max-w-7xl w-full mx-auto px-6 py-8">
        {/* Mobile: tab content */}
        <div className="lg:hidden">
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-6">
            {activeTab === "editor" ? formPanel : previewPanel}
          </div>
        </div>

        {/* Desktop: side-by-side, tabs control emphasis */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-10">
          <div className={`lg:col-span-5 ${activeTab === "preview" ? "opacity-40 pointer-events-none" : ""}`}>
            <div className="bg-slate-900 border border-white/5 rounded-2xl p-8 sticky top-28">
              {formPanel}
            </div>
          </div>
          <div className={`lg:col-span-7 ${activeTab === "editor" ? "opacity-60" : ""}`}>
            {previewPanel}
          </div>
        </div>
      </main>
    </div>
  );
}
