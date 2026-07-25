"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Order {
  id: string;
  templateId: string;
  status: string;
  isPaid: boolean;
  generatedPngUrl: string | null;
  generatedJpgUrl: string | null;
  generatedPdfUrl: string | null;
  generatedPsdUrl: string | null;
  createdAt: string;
  template: {
    name: string;
    previewImageUrl: string | null;
  };
}

export default function CustomerDashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Fetch orders and session
  async function fetchOrders() {
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      
      if (!meRes.ok || !meData.authenticated) {
        router.push("/login?redirect=/orders");
        return;
      }
      setUser(meData.user);

      const ordersRes = await fetch("/api/orders");
      const ordersData = await ordersRes.json();
      setOrders(ordersData);
    } catch (err) {
      console.error("Failed to load orders:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchOrders();
  }, []);

  // Polling for processing orders
  useEffect(() => {
    const hasProcessing = orders.some((o) => o.status === "PROCESSING" || o.status === "PENDING" && o.isPaid);
    if (!hasProcessing) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/orders");
        if (res.ok) {
          const data = await res.json();
          setOrders(data);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [orders]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "DELIVERED":
        return <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs px-2.5 py-1 rounded-full font-semibold">Ready for Download</span>;
      case "PROCESSING":
        return <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs px-2.5 py-1 rounded-full font-semibold animate-pulse">Rendering Design...</span>;
      case "PENDING":
        return <span className="bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 text-xs px-2.5 py-1 rounded-full font-semibold">Awaiting Payment</span>;
      case "CANCELLED":
        return <span className="bg-red-500/10 text-red-400 border border-red-500/20 text-xs px-2.5 py-1 rounded-full font-semibold">Failed</span>;
      default:
        return <span className="bg-slate-500/10 text-slate-400 border border-slate-500/20 text-xs px-2.5 py-1 rounded-full font-semibold">{status}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Header */}
      <header className="border-b border-white/5 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/" className="text-2xl font-black tracking-tight text-white">
            Design<span className="text-purple-500">Hub</span>
          </Link>
          <nav className="flex items-center gap-6">
            <Link href="/" className="text-sm text-slate-300 hover:text-white transition">Gallery</Link>
            {user?.role === "ADMIN" && (
              <Link href="/admin" className="text-sm font-semibold text-purple-400 hover:text-purple-300 transition">
                Admin Dashboard
              </Link>
            )}
            <div className="h-6 w-px bg-white/10" />
            <button
              onClick={handleLogout}
              className="text-sm font-medium bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl transition border border-white/10"
            >
              Sign Out
            </button>
          </nav>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-grow max-w-5xl w-full mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Your Custom Designs</h1>
            <p className="text-sm text-slate-400 mt-1">Track status and download high-resolution output assets.</p>
          </div>
          <button
            onClick={fetchOrders}
            className="p-2.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white transition text-sm"
          >
            🔄 Refresh
          </button>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-500 mx-auto" />
            <p className="mt-4 text-slate-400 text-sm">Loading order records...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 bg-slate-900 border border-white/5 rounded-2xl max-w-md mx-auto">
            <span className="text-4xl">🛍️</span>
            <h3 className="mt-4 font-bold text-lg">No orders yet</h3>
            <p className="text-slate-400 text-sm mt-1">Browse templates and create your first design.</p>
            <Link href="/" className="inline-block mt-6 bg-purple-600 hover:bg-purple-500 px-6 py-3 rounded-xl font-semibold transition text-sm">
              Browse Gallery
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-slate-900 border border-white/5 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-white/10 transition"
              >
                {/* Left: Thumbnail & Name */}
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 bg-slate-950 border border-white/10 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center">
                    {order.generatedPngUrl || order.template.previewImageUrl ? (
                      <img
                        src={order.generatedPngUrl || order.template.previewImageUrl!}
                        alt={order.template.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-slate-500">No Image</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg leading-snug">{order.template.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">Order ID: <span className="font-mono">{order.id}</span></p>
                    <p className="text-xs text-slate-500 mt-0.5">Created on {new Date(order.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>

                {/* Middle: Badge */}
                <div className="flex items-center gap-2">
                  {getStatusBadge(order.status)}
                </div>

                {/* Right: Actions */}
                <div className="flex flex-wrap gap-2.5 items-center">
                  {order.status === "PENDING" && (
                    <Link
                      href={`/template/${order.templateId}`}
                      className="bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition shadow-md shadow-purple-600/10"
                    >
                      Complete Checkout
                    </Link>
                  )}

                  {order.status === "DELIVERED" && (
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={order.generatedPdfUrl!}
                        download
                        className="bg-white text-slate-950 px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-slate-100 transition"
                      >
                        PDF Output
                      </a>
                      <a
                        href={order.generatedPngUrl!}
                        download
                        className="bg-white/10 border border-white/10 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-white/15 transition"
                      >
                        PNG
                      </a>
                      <a
                        href={order.generatedJpgUrl!}
                        download
                        className="bg-white/10 border border-white/10 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-white/15 transition"
                      >
                        JPG
                      </a>
                      {order.generatedPsdUrl && (
                        <a
                          href={order.generatedPsdUrl}
                          download
                          className="bg-purple-600/20 border border-purple-500/20 text-purple-300 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-purple-600/30 transition"
                        >
                          PSD Layered
                        </a>
                      )}
                    </div>
                  )}

                  {order.status === "PROCESSING" && (
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-500" />
                      Rendering high-res prints...
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
