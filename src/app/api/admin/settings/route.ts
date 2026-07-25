import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

function maskKey(key: string | null | undefined): string {
  if (!key) return "";
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let settings = await prisma.appSettings.findUnique({ where: { id: "default" } });
    if (!settings) {
      settings = await prisma.appSettings.create({
        data: {
          id: "default",
          stripeEnabled: !!process.env.STRIPE_SECRET_KEY,
          flutterwaveEnabled: !!process.env.FLUTTERWAVE_SECRET_KEY,
          coinbaseEnabled: !!process.env.COINBASE_COMMERCE_API_KEY,
        },
      });
    }

    return NextResponse.json({
      stripeEnabled: settings.stripeEnabled,
      stripeKeySet: !!(settings.stripeKey || process.env.STRIPE_SECRET_KEY),
      stripeKeyMasked: maskKey(settings.stripeKey || process.env.STRIPE_SECRET_KEY),
      flutterwaveEnabled: settings.flutterwaveEnabled,
      flutterwaveKeySet: !!(settings.flutterwaveKey || process.env.FLUTTERWAVE_SECRET_KEY),
      flutterwaveKeyMasked: maskKey(settings.flutterwaveKey || process.env.FLUTTERWAVE_SECRET_KEY),
      coinbaseEnabled: settings.coinbaseEnabled,
      coinbaseKeySet: !!(settings.coinbaseKey || process.env.COINBASE_COMMERCE_API_KEY),
      coinbaseKeyMasked: maskKey(settings.coinbaseKey || process.env.COINBASE_COMMERCE_API_KEY),
    });
  } catch (err: unknown) {
    console.error("Get Settings Error:", err);
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      stripeEnabled,
      stripeKey,
      flutterwaveEnabled,
      flutterwaveKey,
      coinbaseEnabled,
      coinbaseKey,
    } = body;

    const existing = await prisma.appSettings.findUnique({ where: { id: "default" } });
    const data: Record<string, unknown> = {
      stripeEnabled: !!stripeEnabled,
      flutterwaveEnabled: !!flutterwaveEnabled,
      coinbaseEnabled: !!coinbaseEnabled,
    };

    if (stripeKey?.trim()) data.stripeKey = stripeKey.trim();
    if (flutterwaveKey?.trim()) data.flutterwaveKey = flutterwaveKey.trim();
    if (coinbaseKey?.trim()) data.coinbaseKey = coinbaseKey.trim();

    const settings = existing
      ? await prisma.appSettings.update({ where: { id: "default" }, data })
      : await prisma.appSettings.create({ data: { id: "default", ...data } });

    await logAudit(user.userId, "UPDATE", "AppSettings", "default", {
      stripeEnabled: settings.stripeEnabled,
      flutterwaveEnabled: settings.flutterwaveEnabled,
      coinbaseEnabled: settings.coinbaseEnabled,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error("Update Settings Error:", err);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
