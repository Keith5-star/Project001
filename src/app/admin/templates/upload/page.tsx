"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Upload, ArrowLeft, FileText, Info, ChevronRight, ChevronLeft } from "lucide-react";

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface FieldMapping {
  psdLayerName: string;
  label: string;
  fieldType: "TEXT" | "DATE" | "IMAGE_UPLOAD";
  required: boolean;
  sortOrder: number;
}

export default function AdminTemplateUploadPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [allowPsdDownload, setAllowPsdDownload] = useState(false);
  const [psdFileUrl, setPsdFileUrl] = useState("");
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldMapping[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await fetch("/api/admin/categories");
        if (res.ok) {
          setCategories(await res.json());
        }
      } catch (err) {
        console.error("Failed to load categories:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchCategories();
  }, []);

  const handleInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !categoryId || !file) {
      setError("All fields are required");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", name);

      const res = await fetch("/api/admin/templates/inspect", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to inspect PSD");

      setPsdFileUrl(data.psdFileUrl);
      setPreviewImageUrl(data.previewImageUrl);
      setFields(data.layers);
      setStep(2);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Inspection failed");
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async () => {
    setUploading(true);
    setError("");

    try {
      const res = await fetch("/api/admin/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          categoryId,
          psdFileUrl,
          previewImageUrl,
          allowPsdDownload,
          fields,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create template");

      router.push("/admin/templates");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setUploading(false);
    }
  };

  const updateField = (index: number, updates: Partial<FieldMapping>) => {
    setFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...updates } : f)));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
          <span className="text-gray-600 text-sm">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Upload Template</h1>
          <p className="text-sm text-gray-500 mt-1">
            {step === 1 ? "Step 1: Upload PSD file" : "Step 2: Map layers to form fields"}
          </p>
        </div>
        <Link
          href="/admin/templates"
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft size={16} />
          Back to Templates
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {step === 1 ? (
        <div className="max-w-2xl bg-white border border-gray-200 rounded-lg shadow-sm">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Upload size={20} />
              Upload PSD File
            </h2>
          </div>
          <form onSubmit={handleInspect} className="p-6 space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Template Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. Modern Business Card"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Select a category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">PSD File</label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition">
                <input
                  type="file"
                  accept=".psd"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="file-upload"
                  required
                />
                <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center">
                  <FileText size={48} className="text-gray-400 mb-3" />
                  <p className="text-sm text-gray-600">
                    {file ? file.name : "Click to upload or drag and drop"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">PSD files only</p>
                </label>
              </div>
              <div className="flex items-start gap-2 mt-2 text-xs text-gray-500">
                <Info size={14} className="mt-0.5 flex-shrink-0" />
                <p>The system will inspect PSD layers so you can map each to a customer form field.</p>
              </div>
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg transition disabled:opacity-50"
            >
              {uploading ? "Inspecting Layers..." : "Inspect PSD & Continue"}
              <ChevronRight size={16} />
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {previewImageUrl && (
              <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                <h3 className="text-sm font-medium text-gray-700 mb-3">Preview</h3>
                <img src={previewImageUrl} alt="Preview" className="w-full rounded-lg border border-gray-200" />
              </div>
            )}

            <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${previewImageUrl ? "lg:col-span-2" : "lg:col-span-3"}`}>
              <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Field Mapping</h2>
                <span className="text-xs bg-blue-100 text-blue-700 px-2.5 py-1 rounded-full">
                  {fields.length} layers detected
                </span>
              </div>

              {fields.length === 0 ? (
                <div className="p-8 text-center text-gray-500 text-sm">
                  No editable layers detected. You can still create the template.
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {fields.map((field, index) => (
                    <div key={field.psdLayerName} className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-3">
                        <p className="text-xs text-gray-500 uppercase">Layer</p>
                        <p className="text-sm font-mono text-gray-800">{field.psdLayerName}</p>
                      </div>
                      <div className="md:col-span-3">
                        <label className="text-xs text-gray-500 uppercase">Label</label>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => updateField(index, { label: e.target.value })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mt-1"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs text-gray-500 uppercase">Type</label>
                        <select
                          value={field.fieldType}
                          onChange={(e) =>
                            updateField(index, {
                              fieldType: e.target.value as FieldMapping["fieldType"],
                            })
                          }
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mt-1"
                        >
                          <option value="TEXT">Text</option>
                          <option value="DATE">Date</option>
                          <option value="IMAGE_UPLOAD">Image Upload</option>
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs text-gray-500 uppercase">Order</label>
                        <input
                          type="number"
                          value={field.sortOrder}
                          onChange={(e) => updateField(index, { sortOrder: parseInt(e.target.value, 10) || 0 })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mt-1"
                        />
                      </div>
                      <div className="md:col-span-2 flex items-end">
                        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(e) => updateField(index, { required: e.target.checked })}
                            className="rounded border-gray-300"
                          />
                          Required
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={allowPsdDownload}
                onChange={(e) => setAllowPsdDownload(e.target.checked)}
                className="rounded border-gray-300"
              />
              <div>
                <p className="text-sm font-medium text-gray-900">Allow editable PSD download</p>
                <p className="text-xs text-gray-500">Customers receive a layered PSD file after payment</p>
              </div>
            </label>
          </div>

          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 px-6 py-3 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              <ChevronLeft size={16} />
              Back
            </button>
            <button
              type="button"
              onClick={handleCreate}
              disabled={uploading}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg transition disabled:opacity-50"
            >
              {uploading ? "Creating Template..." : "Create Template"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
