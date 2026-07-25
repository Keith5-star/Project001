import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { getPaymentProvider } from "@/lib/payments";

export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orderId, method } = await req.json();

    if (!orderId || !method) {
      return NextResponse.json({ error: "Missing orderId or payment method" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Flat price for design generation: $10.00 USD
    const price = 10.0;
    const currency = "USD";

    const provider = await getPaymentProvider(method);
    const checkoutResult = await provider.createCheckout(
      orderId,
      price,
      currency,
      user.email
    );

    if (!checkoutResult.success) {
      return NextResponse.json({ error: checkoutResult.message || "Failed to create checkout" }, { status: 500 });
    }

    return NextResponse.json({ success: true, url: checkoutResult.url });
  } catch (err: any) {
    console.error("Checkout API Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
