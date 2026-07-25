"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import TemplateCard from "@/components/TemplateCard";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

interface Template {
  id: string;
  name: string;
  categoryId: string;
  previewImageUrl: string | null;
  status: string;
  category?: { id: string; name: string; slug: string };
}

export default function AllToolsPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [catsRes, tmplsRes] = await Promise.all([
          fetch("/api/admin/categories"),
          fetch("/api/templates"),
        ]);
        const cats: Category[] = await catsRes.json();
        setCategories(cats);
        setTemplates(await tmplsRes.json());

        const slug = new URLSearchParams(window.location.search).get("category");
        if (slug) {
          const match = cats.find((c) => c.slug === slug);
          if (match) setCategoryFilter(match.id);
        }
      } catch (err) {
        console.error("Failed to load tools:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      const matchesCategory = categoryFilter === "all" || t.categoryId === categoryFilter;
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.category?.name.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [templates, search, categoryFilter]);

  const grouped = useMemo(() => {
    if (search.trim() || categoryFilter !== "all") {
      return [{ category: null as Category | null, templates: filtered }];
    }
    return categories
      .map((cat) => ({
        category: cat,
        templates: filtered.filter((t) => t.categoryId === cat.id),
      }))
      .filter((g) => g.templates.length > 0);
  }, [categories, filtered, search, categoryFilter]);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <SiteHeader />

      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-10">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search for tools..."
              className="w-full bg-slate-900 border border-white/10 rounded-xl pl-11 pr-4 py-3.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-lime-400/50 transition"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-slate-900 border border-white/10 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-lime-400/50 transition sm:w-56"
          >
            <option value="all" className="text-slate-900">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id} className="text-slate-900">
                {cat.name}
              </option>
            ))}
          </select>
          <span className="text-xs font-bold uppercase tracking-widest text-slate-500 whitespace-nowrap">
            {filtered.length} {filtered.length === 1 ? "Tool" : "Tools"} Found
          </span>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-lime-400 mx-auto" />
            <p className="mt-4 text-slate-400 text-sm">Loading tools...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-white/5 rounded-2xl border border-white/5 max-w-md mx-auto">
            <h3 className="font-bold text-lg">No tools found</h3>
            <p className="text-slate-400 text-sm mt-1">Try a different search or category.</p>
          </div>
        ) : (
          <div className="space-y-14">
            {grouped.map(({ category, templates: groupTemplates }) => (
              <section key={category?.id ?? "all"}>
                {category && (
                  <div className="mb-6">
                    <h2 className="text-xl font-black uppercase tracking-wide flex items-center gap-3">
                      <span className="w-1 h-6 bg-lime-400 rounded-full" />
                      {category.name}
                    </h2>
                    {category.description && (
                      <p className="mt-2 text-sm text-slate-400 max-w-3xl">{category.description}</p>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {groupTemplates.map((tmpl) => (
                    <TemplateCard
                      key={tmpl.id}
                      id={tmpl.id}
                      name={tmpl.name}
                      previewImageUrl={tmpl.previewImageUrl}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
