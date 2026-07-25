"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
}

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [catsRes, tmplsRes] = await Promise.all([
          fetch("/api/admin/categories"),
          fetch("/api/templates"),
        ]);
        setCategories(await catsRes.json());
        setTemplates(await tmplsRes.json());
      } catch (err) {
        console.error("Failed to load home data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const featured = templates.slice(0, 6);

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-lime-400/30 selection:text-white">
      <SiteHeader />

      <section className="relative py-20 px-6 max-w-7xl mx-auto text-center overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-lime-400/5 blur-[120px] rounded-full pointer-events-none" />
        <h1 className="text-5xl md:text-6xl font-black tracking-tight max-w-3xl mx-auto leading-tight">
          Create Professional Sample{" "}
          <span className="text-lime-400">Documents in Seconds.</span>
        </h1>
        <p className="mt-6 text-lg text-slate-400 max-w-xl mx-auto font-light leading-relaxed">
          Generate professional-looking sample documents instantly. Perfect for testing,
          development, and demonstrations.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/all-tools"
            className="bg-lime-400 hover:bg-lime-300 text-slate-950 font-bold px-8 py-3.5 rounded-xl transition"
          >
            Get Started
          </Link>
          <Link
            href="/login"
            className="border border-white/20 hover:bg-white/5 text-white font-semibold px-8 py-3.5 rounded-xl transition"
          >
            Login
          </Link>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16 border-t border-white/5">
        <div className="flex items-center justify-between mb-10">
          <h2 className="text-2xl font-black uppercase tracking-wide">Featured Tools</h2>
          <Link
            href="/all-tools"
            className="text-sm font-semibold text-lime-400 hover:text-lime-300 transition"
          >
            All Tools →
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-lime-400 mx-auto" />
          </div>
        ) : featured.length === 0 ? (
          <div className="text-center py-16 bg-white/5 rounded-2xl border border-white/5">
            <p className="text-slate-400">No templates yet. Check back soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.map((tmpl) => (
              <TemplateCard
                key={tmpl.id}
                id={tmpl.id}
                name={tmpl.name}
                previewImageUrl={tmpl.previewImageUrl}
              />
            ))}
          </div>
        )}

        {!loading && categories.length > 0 && (
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/all-tools?category=${cat.slug}`}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-white/5 text-slate-300 hover:bg-lime-400/10 hover:text-lime-400 border border-white/5 transition"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
