"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Order {
  id: string;
  status: string;
  isPaid: boolean;
  createdAt: string;
  submittedData: string;
  generatedPngUrl: string | null;
  generatedJpgUrl: string | null;
  generatedPdfUrl: string | null;
  generatedPsdUrl: string | null;
  template: {
    id: string;
    name: string;
    previewImageUrl: string | null;
  };
  user: {
    id: string;
    name: string;
    email: string;
  };
  payment?: {
    id: string;
    amount: number;
    method: string;
    status: string;
  };
}

export default function AdminOrderDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchOrder() {
    try {
      const res = await fetch(`/api/admin/orders/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setOrder(data);
      } else {
        setError("Failed to load order");
      }
    } catch (err) {
      console.error("Failed to load order:", err);
      setError("Failed to load order");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchOrder();
  }, [params.id]);

  const handleStatusChange = async (newStatus: string) => {
    setActionLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/admin/orders/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update order status");
      }

      fetchOrder();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!confirm("Regenerate the design files? This will re-process the order with current data.")) {
      return;
    }

    setActionLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/admin/orders/${params.id}/regenerate`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to regenerate design");
      }

      fetchOrder();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const submittedData = order ? JSON.parse(order.submittedData) : {};

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-500 mr-3" />
        Loading order details...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div>Order not found</div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Order Details</h1>
          <p className="text-sm text-slate-400 mt-1">View and manage order #{order.id.slice(0, 8)}...</p>
        </div>
        <Link
          href="/admin/orders"
          className="text-sm font-medium text-slate-300 hover:text-white transition"
        >
          ← Back to Orders
        </Link>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/40 text-red-200 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Order Info */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-bold mb-4">Order Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Order ID</p>
                <p className="text-sm font-mono text-slate-200">{order.id}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Status</p>
                <span className={`inline-block text-xs font-semibold px-3 py-1 rounded-full border ${
                  order.status === "DELIVERED"
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    : order.status === "PROCESSING"
                    ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                    : order.status === "PENDING"
                    ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"
                    : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                }`}>
                  {order.status}
                </span>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Customer</p>
                <p className="text-sm text-slate-200">{order.user.name}</p>
                <p className="text-xs text-slate-500">{order.user.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Template</p>
                <p className="text-sm text-slate-200">{order.template.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Created</p>
                <p className="text-sm text-slate-200">{new Date(order.createdAt).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Payment</p>
                <p className="text-sm text-slate-200">
                  {order.isPaid ? (
                    <span className="text-emerald-400">Paid (${order.payment?.amount || 0})</span>
                  ) : (
                    <span className="text-yellow-400">Unpaid</span>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Submitted Data */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-bold mb-4">Submitted Data</h2>
            {Object.keys(submittedData).length === 0 ? (
              <p className="text-slate-500 text-sm">No data submitted</p>
            ) : (
              <div className="space-y-3">
                {Object.entries(submittedData).map(([key, value]) => (
                  <div key={key} className="p-3 bg-white/5 rounded-xl border border-white/5">
                    <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{key}</p>
                    {typeof value === "string" && value.startsWith("/uploads/") ? (
                      <img src={value} alt={key} className="max-w-[200px] h-auto rounded-lg border border-white/10" />
                    ) : (
                      <p className="text-sm text-slate-200 break-all">{String(value)}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Generated Files */}
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-bold mb-4">Generated Files</h2>
            {order.generatedPngUrl || order.generatedJpgUrl || order.generatedPdfUrl ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {order.generatedPdfUrl && (
                  <a
                    href={order.generatedPdfUrl}
                    download
                    className="flex items-center gap-3 p-4 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition"
                  >
                    <span className="text-2xl">📄</span>
                    <div>
                      <p className="text-sm font-semibold text-slate-200">PDF</p>
                      <p className="text-xs text-slate-500">Print-ready</p>
                    </div>
                  </a>
                )}
                {order.generatedPngUrl && (
                  <a
                    href={order.generatedPngUrl}
                    download
                    className="flex items-center gap-3 p-4 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition"
                  >
                    <span className="text-2xl">🖼️</span>
                    <div>
                      <p className="text-sm font-semibold text-slate-200">PNG</p>
                      <p className="text-xs text-slate-500">High-res image</p>
                    </div>
                  </a>
                )}
                {order.generatedJpgUrl && (
                  <a
                    href={order.generatedJpgUrl}
                    download
                    className="flex items-center gap-3 p-4 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition"
                  >
                    <span className="text-2xl">📷</span>
                    <div>
                      <p className="text-sm font-semibold text-slate-200">JPG</p>
                      <p className="text-xs text-slate-500">Compressed</p>
                    </div>
                  </a>
                )}
              </div>
            ) : (
              <p className="text-slate-500 text-sm">No files generated yet</p>
            )}
          </div>
        </div>

        {/* Right Column - Actions */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-bold mb-4">Actions</h2>
            <div className="space-y-3">
              <button
                onClick={() => handleStatusChange("PROCESSING")}
                disabled={actionLoading || order.status === "PROCESSING"}
                className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white font-semibold py-3 rounded-xl transition text-sm"
              >
                Mark as Processing
              </button>
              <button
                onClick={() => handleStatusChange("DELIVERED")}
                disabled={actionLoading || order.status === "DELIVERED"}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-semibold py-3 rounded-xl transition text-sm"
              >
                Mark as Delivered
              </button>
              <button
                onClick={() => handleStatusChange("CANCELLED")}
                disabled={actionLoading || order.status === "CANCELLED"}
                className="w-full bg-red-600 hover:bg-red-500 disabled:bg-slate-700 text-white font-semibold py-3 rounded-xl transition text-sm"
              >
                Cancel Order
              </button>
              <button
                onClick={handleRegenerate}
                disabled={actionLoading}
                className="w-full bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold py-3 rounded-xl transition text-sm"
              >
                {actionLoading ? "Regenerating..." : "Regenerate Files"}
              </button>
            </div>
          </div>

          {/* Preview */}
          {order.generatedPngUrl || order.template.previewImageUrl && (
            <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 shadow-lg">
              <h2 className="text-lg font-bold mb-4">Preview</h2>
              <img
                src={order.generatedPngUrl || order.template.previewImageUrl!}
                alt="Preview"
                className="w-full rounded-xl border border-white/10"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
