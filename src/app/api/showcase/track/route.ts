import crypto from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';
import { recordStorefrontEvent } from '@/lib/d2c/analytics-service';

const ALLOWED_EVENTS = new Set([
  'page_view',
  'product_view',
  'add_to_cart',
  'begin_checkout',
  'otp_verified',
  'payment_attempt',
  'purchase',
  'search_zero_result',
]);

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const rawEvent = String(body?.eventType || 'page_view');
  const eventType = ALLOWED_EVENTS.has(rawEvent) ? rawEvent : 'page_view';
  const rawPath = String(body?.path || '/showcase').slice(0, 120);
  const source = String(body?.source || 'Direct').slice(0, 40);
  const campaign = String(body?.campaign || '').slice(0, 60);
  const visitorId = String(body?.visitorId || '').slice(0, 64) || crypto.randomUUID();
  const sessionId = String(body?.sessionId || '').slice(0, 64) || crypto.randomUUID();

  const ua = req.headers.get('user-agent') || '';
  const device = /mobile|android|iphone/i.test(ua) ? 'mobile' : 'desktop';
  const customer = await getAuthenticatedD2cCustomer().catch(() => null);

  after(async () => {
    await recordStorefrontEvent({
      sessionId,
      visitorId,
      customerId: customer?.id ?? null,
      eventType,
      path: rawPath,
      productSlug: body?.productSlug ? String(body.productSlug).slice(0, 80) : null,
      searchQuery: body?.searchQuery ? String(body.searchQuery).slice(0, 120) : null,
      source,
      campaign,
      device,
      metaJson: body?.meta && typeof body.meta === 'object' ? body.meta : undefined,
    }).catch(() => {});
  });

  return NextResponse.json({ ok: true });
}
