import { NextResponse } from 'next/server';
import { verifyRazorpayWebhookSignature } from '@/lib/d2c/checkout-rules';
import { settleRazorpayWebhook } from '@/lib/d2c/checkout-service';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature');
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

  if (!secret) {
    return NextResponse.json(
      { error: 'RAZORPAY_WEBHOOK_SECRET is not configured.' },
      { status: 500 }
    );
  }

  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  const payload = JSON.parse(rawBody || '{}') as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          method?: string;
          error_description?: string;
          notes?: { orderId?: string };
        };
      };
    };
  };

  const eventName = payload.event || 'unknown';
  const eventId =
    req.headers.get('x-razorpay-event-id') ||
    `${eventName}:${payload.payload?.payment?.entity?.id || Date.now()}`;
  const entity = payload.payload?.payment?.entity;

  const result = await settleRazorpayWebhook({
    eventId,
    eventName,
    gatewayOrderId: entity?.order_id,
    gatewayPaymentId: entity?.id,
    orderIdNote: entity?.notes?.orderId,
    capturedPaise: entity?.amount,
    method: entity?.method,
    errorDesc: entity?.error_description,
  });

  return NextResponse.json(result);
}
