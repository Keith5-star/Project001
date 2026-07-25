"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function MockCheckoutForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const orderId = searchParams.get("orderId");
  const paymentId = searchParams.get("paymentId");
  const amount = searchParams.get("amount") || "10.00";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const simulatePayment = async (status: "success" | "failure") => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/payments/webhook?provider=mock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          paymentId,
          status,
        }),
      });

      if (!res.ok) {
        throw new Error("Webhook simulation failed");
      }

      if (status === "success") {
        setSuccess(true);
        setTimeout(() => {
          router.push(`/orders`);
        }, 2000);
      } else {
        setError("Payment simulation failed. You can try again.");
      }
    } catch (err: any) {
      setError(err.message || "Failed to contact payment webhook");
    } finally {
      setLoading(false);
    }
  };

  if (!orderId || !paymentId) {
    return (
      <div className="text-white text-center">
        <p className="text-lg">Invalid checkout arguments</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
      <h1 className="text-2xl font-bold text-white text-center mb-6">
        💳 Mock Payment Gateway
      </h1>
      
      <div className="bg-slate-800/50 rounded-xl p-4 mb-6 border border-slate-700">
        <div className="flex justify-between text-sm mb-2 text-slate-300">
          <span>Order ID:</span>
          <span className="font-mono text-white">{orderId}</span>
        </div>
        <div className="flex justify-between text-sm mb-2 text-slate-300">
          <span>Transaction ID:</span>
          <span className="font-mono text-white text-xs">{paymentId}</span>
        </div>
        <div className="border-t border-slate-700 my-2 pt-2 flex justify-between font-semibold text-white">
          <span>Total Amount:</span>
          <span className="text-emerald-400">${parseFloat(amount).toFixed(2)} USD</span>
        </div>
      </div>

      {success && (
        <div className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-sm px-4 py-3 rounded-lg mb-6 text-center">
          🎉 Payment Successful! Redirecting to orders...
        </div>
      )}

      {error && (
        <div className="bg-red-500/20 border border-red-500/30 text-red-300 text-xs px-4 py-3 rounded-lg mb-6 text-center">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <button
          onClick={() => simulatePayment("success")}
          disabled={loading || success}
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3.5 rounded-xl shadow-lg transition disabled:opacity-50"
        >
          {loading ? "Processing..." : "Simulate Payment Success"}
        </button>

        <button
          onClick={() => simulatePayment("failure")}
          disabled={loading || success}
          className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold py-3.5 rounded-xl border border-slate-700 transition disabled:opacity-50"
        >
          Simulate Payment Failure
        </button>
      </div>
    </div>
  );
}

export default function MockCheckoutPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <Suspense fallback={<div className="text-white text-center">Loading checkout session...</div>}>
        <MockCheckoutForm />
      </Suspense>
    </div>
  );
}
