import { prisma } from "./db";

export interface CheckoutResult {
  url?: string;
  paymentId: string;
  success: boolean;
  message?: string;
}

export interface WebhookResult {
  success: boolean;
  orderId?: string;
  paymentStatus?: "SUCCEEDED" | "FAILED" | "PENDING";
  providerRef?: string;
  amount?: number;
}

export interface PaymentProvider {
  createCheckout(
    orderId: string,
    amount: number,
    currency: string,
    userEmail: string
  ): Promise<CheckoutResult>;
  handleWebhook(payload: unknown, headers?: unknown): Promise<WebhookResult>;
}

async function getSettings() {
  return prisma.appSettings.findUnique({ where: { id: "default" } });
}

export class MockPaymentProvider implements PaymentProvider {
  async createCheckout(
    orderId: string,
    amount: number,
    currency: string,
    _userEmail: string
  ): Promise<CheckoutResult> {
    const paymentId = `mock_pay_${Date.now()}`;

    await prisma.payment.create({
      data: {
        orderId,
        amount,
        currency,
        method: "CARD",
        providerRef: paymentId,
        status: "PENDING",
      },
    });

    return {
      success: true,
      url: `/checkout/mock?orderId=${orderId}&paymentId=${paymentId}&amount=${amount}`,
      paymentId,
    };
  }

  async handleWebhook(payload: { orderId?: string; paymentId?: string; status?: string }): Promise<WebhookResult> {
    const { orderId, paymentId, status } = payload;

    if (!orderId || !paymentId) {
      return { success: false };
    }

    return {
      success: true,
      orderId,
      paymentStatus: status === "success" ? "SUCCEEDED" : "FAILED",
      providerRef: paymentId,
    };
  }
}

export class StripeProvider implements PaymentProvider {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.STRIPE_SECRET_KEY || "";
  }

  async createCheckout(
    orderId: string,
    amount: number,
    currency: string,
    userEmail: string
  ): Promise<CheckoutResult> {
    if (!this.apiKey) {
      console.log("Stripe API key missing. Falling back to Mock Payment.");
      return new MockPaymentProvider().createCheckout(orderId, amount, currency, userEmail);
    }

    try {
      const params = new URLSearchParams({
        "payment_method_types[0]": "card",
        "line_items[0][price_data][currency]": currency.toLowerCase(),
        "line_items[0][price_data][product_data][name]": `Design Customization Order #${orderId}`,
        "line_items[0][price_data][unit_amount]": Math.round(amount * 100).toString(),
        "line_items[0][quantity]": "1",
        mode: "payment",
        success_url: `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/orders?orderId=${orderId}&status=success`,
        cancel_url: `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/orders?orderId=${orderId}&status=cancel`,
        customer_email: userEmail,
        "metadata[orderId]": orderId,
      });

      const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });

      const session = await response.json();

      if (!response.ok) {
        throw new Error(session.error?.message || "Stripe session creation failed");
      }

      await prisma.payment.create({
        data: {
          orderId,
          amount,
          currency,
          method: "CARD",
          providerRef: session.id,
          status: "PENDING",
        },
      });

      return {
        success: true,
        url: session.url,
        paymentId: session.id,
      };
    } catch (e: unknown) {
      console.error("Stripe Checkout Error:", e);
      const message = e instanceof Error ? e.message : "Failed to create Stripe session";
      return { success: false, paymentId: "", message };
    }
  }

  async handleWebhook(payload: { type?: string; data?: { object?: { metadata?: { orderId?: string }; id?: string; amount_total?: number } } }): Promise<WebhookResult> {
    try {
      const session = payload.data?.object;

      if (payload.type === "checkout.session.completed" && session) {
        const orderId = session.metadata?.orderId;
        return {
          success: true,
          orderId,
          paymentStatus: "SUCCEEDED",
          providerRef: session.id,
          amount: session.amount_total ? session.amount_total / 100 : 0,
        };
      }
    } catch (e) {
      console.error("Stripe Webhook Error:", e);
    }
    return { success: false };
  }
}

export class FlutterwaveProvider implements PaymentProvider {
  private secretKey: string;

  constructor(secretKey?: string) {
    this.secretKey = secretKey || process.env.FLUTTERWAVE_SECRET_KEY || "";
  }

  async createCheckout(
    orderId: string,
    amount: number,
    currency: string,
    userEmail: string
  ): Promise<CheckoutResult> {
    if (!this.secretKey) {
      console.log("Flutterwave API key missing. Falling back to Mock Payment.");
      return new MockPaymentProvider().createCheckout(orderId, amount, currency, userEmail);
    }

    try {
      const tx_ref = `flw_tx_${orderId}_${Date.now()}`;

      const response = await fetch("https://api.flutterwave.com/v3/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tx_ref,
          amount: amount.toString(),
          currency: currency.toUpperCase(),
          redirect_url: `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/orders?orderId=${orderId}`,
          customer: { email: userEmail },
          customizations: {
            title: "Custom Design Platform",
            description: `Payment for Order #${orderId}`,
          },
          meta: { orderId },
        }),
      });

      const resData = await response.json();

      if (!response.ok || resData.status !== "success") {
        throw new Error(resData.message || "Flutterwave payment initialization failed");
      }

      await prisma.payment.create({
        data: {
          orderId,
          amount,
          currency,
          method: "MOBILE_MONEY",
          providerRef: tx_ref,
          status: "PENDING",
        },
      });

      return { success: true, url: resData.data.link, paymentId: tx_ref };
    } catch (e: unknown) {
      console.error("Flutterwave Payment Error:", e);
      const message = e instanceof Error ? e.message : "Failed to create Flutterwave checkout link";
      return { success: false, paymentId: "", message };
    }
  }

  async handleWebhook(payload: { event?: string; data?: { meta?: { orderId?: string }; status?: string; tx_ref?: string; amount?: number } }): Promise<WebhookResult> {
    try {
      if (payload.event === "charge.completed" && payload.data) {
        const data = payload.data;
        const orderId = data.meta?.orderId;
        const status = data.status === "successful" ? "SUCCEEDED" : "FAILED";
        return {
          success: true,
          orderId,
          paymentStatus: status,
          providerRef: data.tx_ref,
          amount: data.amount,
        };
      }
    } catch (e) {
      console.error("Flutterwave Webhook Error:", e);
    }
    return { success: false };
  }
}

export class CoinbaseCommerceProvider implements PaymentProvider {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.COINBASE_COMMERCE_API_KEY || "";
  }

  async createCheckout(
    orderId: string,
    amount: number,
    currency: string,
    userEmail: string
  ): Promise<CheckoutResult> {
    if (!this.apiKey) {
      console.log("Coinbase Commerce API key missing. Falling back to Mock Payment.");
      return new MockPaymentProvider().createCheckout(orderId, amount, currency, userEmail);
    }

    try {
      const response = await fetch("https://api.commerce.coinbase.com/charges", {
        method: "POST",
        headers: {
          "X-CC-Api-Key": this.apiKey,
          "X-CC-Version": "2018-03-22",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: `Design Customization Order #${orderId}`,
          description: "Custom marketing materials",
          local_price: {
            amount: amount.toString(),
            currency: currency.toUpperCase(),
          },
          pricing_type: "fixed_price",
          metadata: { orderId },
          redirect_url: `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/orders?orderId=${orderId}`,
          cancel_url: `${process.env.NEXTAUTH_URL || "http://localhost:3000"}/orders?orderId=${orderId}`,
        }),
      });

      const resData = await response.json();

      if (!response.ok || !resData.data) {
        throw new Error(resData.error?.message || "Coinbase Commerce charge creation failed");
      }

      await prisma.payment.create({
        data: {
          orderId,
          amount,
          currency,
          method: "CRYPTO",
          providerRef: resData.data.id,
          status: "PENDING",
        },
      });

      return { success: true, url: resData.data.hosted_url, paymentId: resData.data.id };
    } catch (e: unknown) {
      console.error("Coinbase Commerce Error:", e);
      const message = e instanceof Error ? e.message : "Failed to initiate Coinbase charge";
      return { success: false, paymentId: "", message };
    }
  }

  async handleWebhook(payload: { event?: { type?: string; data?: { metadata?: { orderId?: string }; code?: string; pricing?: { local?: { amount?: string } } } } }): Promise<WebhookResult> {
    try {
      const event = payload.event;
      if (event?.type && event.data) {
        const orderId = event.data.metadata?.orderId;
        let status: "SUCCEEDED" | "FAILED" | "PENDING" = "PENDING";

        if (event.type === "charge:confirmed") status = "SUCCEEDED";
        else if (event.type === "charge:failed") status = "FAILED";

        return {
          success: true,
          orderId,
          paymentStatus: status,
          providerRef: event.data.code,
          amount: parseFloat(event.data.pricing?.local?.amount || "0"),
        };
      }
    } catch (e) {
      console.error("Coinbase Webhook Error:", e);
    }
    return { success: false };
  }
}

export async function getPaymentProvider(method: string): Promise<PaymentProvider> {
  const settings = await getSettings();

  switch (method.toUpperCase()) {
    case "CARD":
      if (settings?.stripeEnabled && settings.stripeKey) {
        return new StripeProvider(settings.stripeKey);
      }
      return new StripeProvider();
    case "MOBILE_MONEY":
      if (settings?.flutterwaveEnabled && settings.flutterwaveKey) {
        return new FlutterwaveProvider(settings.flutterwaveKey);
      }
      return new FlutterwaveProvider();
    case "CRYPTO":
      if (settings?.coinbaseEnabled && settings.coinbaseKey) {
        return new CoinbaseCommerceProvider(settings.coinbaseKey);
      }
      return new CoinbaseCommerceProvider();
    default:
      return new MockPaymentProvider();
  }
}
