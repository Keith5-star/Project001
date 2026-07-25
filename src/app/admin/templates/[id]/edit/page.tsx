"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Field {
  id: string;
  label: string;
  psdLayerName: string;
  fieldType: string;
  required: boolean;
  sortOrder: number;
}

interface Template {
  id: string;
  name: string;
  categoryId: string;
  previewImageUrl: string | null;
  status: string;
  category: {
    id: string;
    name: string;
  };
  fields: Field[];
}

interface Category {
  id: string;
  name: string;
}

export default function AdminTemplateEditPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [template, setTemplate] = useState<Template | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchData() {
      try {
        const [tmplRes, catsRes] = await Promise.all([
          fetch("/api/admin/templates"),
          fetch("/api/admin/categories"),
        ]);

        if (tmplRes.ok && catsRes.ok) {
          const templates = await tmplRes.json();
          const categories = await catsRes.json();
          
          const found = templates.find((t: Template) => t.id === params.id);
          if (found) {
            setTemplate(found);
            setName(found.name);
            setCategoryId(found.categoryId);
            setStatus(found.status);
          }
          setCategories(categories);
        }
      } catch (err) {
        console.error("Failed to load data:", err);
        setError("Failed to load template data");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const res = await fetch(`/api/admin/templates/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, categoryId, status }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to update template");
      }

      router.push("/admin/templates");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-500 mr-3" />
        Loading...
      </div>
    );
  }

  if (!template) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div>Template not found</div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Edit Template</h1>
          <p className="text-sm text-slate-400 mt-1">Update template details and configuration.</p>
        </div>
        <Link
          href="/admin/templates"
          className="text-sm font-medium text-slate-300 hover:text-white transition"
        >
          ← Back to Templates
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Edit Form */}
        <div className="lg:col-span-7 bg-slate-900 border border-white/5 rounded-2xl p-8 shadow-lg">
          {error && (
            <div className="bg-red-500/20 border border-red-500/40 text-red-200 text-xs px-4 py-3 rounded-lg mb-6">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Template Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 transition text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition text-sm"
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id} className="text-slate-900">
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition text-sm"
              >
                <option value="ACTIVE" className="text-slate-900">Active</option>
                <option value="INACTIVE" className="text-slate-900">Inactive</option>
              </select>
            </div>

            <div className="flex gap-4 pt-4">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold py-3.5 rounded-xl shadow-lg transition"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <Link
                href="/admin/templates"
                className="px-6 py-3.5 bg-white/5 border border-white/10 text-white font-semibold rounded-xl hover:bg-white/10 transition"
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>

        {/* Fields Info */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-bold mb-4">Template Fields</h2>
            {template.previewImageUrl && (
              <div className="mb-6">
                <img
                  src={template.previewImageUrl}
                  alt="Preview"
                  className="w-full rounded-xl border border-white/10"
                />
              </div>
            )}
            {template.fields.length === 0 ? (
              <p className="text-slate-500 text-sm">No editable fields detected.</p>
            ) : (
              <div className="space-y-3">
                {template.fields
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((field) => (
                    <div key={field.id} className="p-3 bg-white/5 rounded-xl border border-white/5">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold text-sm text-slate-200">{field.label}</h4>
                          <p className="text-xs text-slate-500 font-mono mt-0.5">{field.psdLayerName}</p>
                        </div>
                        <span className="text-xs bg-slate-800 text-slate-300 px-2 py-1 rounded border border-white/5">
                          {field.fieldType}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="bg-slate-900/40 border border-white/5 rounded-xl p-4 text-xs text-slate-400">
            ℹ️ <strong>Note:</strong> To modify editable fields, re-upload the PSD file. The system will automatically re-inspect layers and update field mappings.
          </div>
        </div>
      </div>
    </div>
  );
}
