import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPaymentProvider } from "@/lib/payments";
import { enqueueRenderJob } from "@/lib/queue";

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const providerType = searchParams.get("provider") || "mock";

    const body = await req.json();

    const provider = await getPaymentProvider(providerType);
    const result = await provider.handleWebhook(body);

    if (result.success && result.orderId) {
      const orderId = result.orderId;
      const isSuccess = result.paymentStatus === "SUCCEEDED";

      // Update payment record
      await prisma.payment.updateMany({
        where: { orderId },
        data: {
          status: isSuccess ? "SUCCEEDED" : "FAILED",
          providerRef: result.providerRef,
        },
      });

      if (isSuccess) {
        // Update order status and trigger high-res rendering job
        await prisma.order.update({
          where: { id: orderId },
          data: {
            isPaid: true,
            status: "PROCESSING",
          },
        });

        // Trigger background PSD customization job
        enqueueRenderJob(orderId);
        console.log(`[Webhook] Payment succeeded for Order #${orderId}. Enqueued rendering job.`);
      } else {
        console.log(`[Webhook] Payment failed or is pending for Order #${orderId}.`);
      }

      return NextResponse.json({ received: true });
    }

    return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
  } catch (err: any) {
    console.error("Webhook endpoint error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
