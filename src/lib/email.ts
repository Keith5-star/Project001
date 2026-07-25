export async function sendDeliveryEmail(
  to: string,
  orderId: string,
  downloadUrl: string
): Promise<boolean> {
  // In production, integrate with SendGrid, Resend, or AWS SES.
  console.log(`[Email] Delivery notification sent to ${to}`);
  console.log(`  Order: ${orderId}`);
  console.log(`  Download: ${downloadUrl}`);
  return true;
}
