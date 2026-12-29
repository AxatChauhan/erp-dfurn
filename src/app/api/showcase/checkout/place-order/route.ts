import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  buildCustomerSessionCookieOptions,
  getAuthenticatedD2cCustomer,
} from '@/lib/d2c/customer-session-server';
import {
  D2C_ORDER_ACCESS_COOKIE,
  normalizeIndianMobile,
  signOrderAccessToken,
  validateCheckoutMobileAuth,
} from '@/lib/d2c/customer-session';
import { placeAtomicD2cOrder } from '@/lib/d2c/checkout-service';

export async function POST(req: Request) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';

  const body = await req.json().catch(() => null);
  const customer = await getAuthenticatedD2cCustomer().catch(() => null);
  const mobile =
    normalizeIndianMobile(String(body?.mobile || '')) ||
    (customer ? normalizeIndianMobile(customer.mobile) : null);

  const customerName = String(body?.customerName || customer?.name || '').trim();
  const customerEmail = String(body?.customerEmail || customer?.email || '').trim().toLowerCase();
  const buyerGstin = body?.buyerGstin
    ? String(body.buyerGstin).trim().toUpperCase()
    : customer?.buyerGstin ?? null;

  const addr = body?.address || {};
  const line1 = String(addr.line1 || '').trim();
  const city = String(addr.city || '').trim();
  const state = String(addr.state || '').trim();
  const stateCode = String(addr.stateCode || '24').trim();
  const pincode = String(addr.pincode || '').replace(/\D/g, '').slice(0, 6);

  if (!mobile || !customerName || !line1 || !city || !state || pincode.length !== 6) {
    return NextResponse.json(
      { error: 'Valid mobile, full name, and complete delivery address with 6-digit pincode are required.' },
      { status: 400 }
    );
  }

  const mobileAuth = validateCheckoutMobileAuth({
    sessionMobile: customer?.mobile,
    requestMobile: mobile,
  });
  if (!mobileAuth.ok) {
    return NextResponse.json({ error: mobileAuth.error }, { status: 401 });
  }

  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Cart is empty.' }, { status: 400 });
  }

  const requestId =
    typeof body?.requestId === 'string' && body.requestId.trim()
      ? body.requestId.trim()
      : crypto.randomUUID();

  const res = await placeAtomicD2cOrder({
    requestId,
    ip,
    customerId: customer?.id ?? null,
    mobile,
    customerName,
    customerEmail,
    buyerGstin,
    couponCode: body?.couponCode ? String(body.couponCode).trim() : null,
    installDate: body?.installDate ? String(body.installDate).trim() : null,
    installTime: body?.installTime ? String(body.installTime).trim() : null,
    trafficSource: body?.trafficSource ? String(body.trafficSource) : 'direct',
    utmCampaign: body?.utmCampaign ? String(body.utmCampaign) : null,
    address: {
      line1,
      landmark: String(addr.landmark || '').trim(),
      city,
      state,
      stateCode,
      pincode,
      floor: String(addr.floor || '').trim(),
      hasLift: Boolean(addr.hasLift),
    },
    items,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  const orderAccessToken = signOrderAccessToken(res.order.id);
  const response = NextResponse.json(
    {
      ok: true,
      idempotent: res.idempotent,
      orderId: res.order.id,
      orderAccessToken,
      totalInr: Math.round(res.order.totalPaise / 100),
      totalPaise: res.order.totalPaise,
      status: res.order.status,
    },
    { status: res.idempotent ? 200 : 201 }
  );
  response.cookies.set(
    D2C_ORDER_ACCESS_COOKIE,
    orderAccessToken,
    buildCustomerSessionCookieOptions(7 * 24 * 60 * 60)
  );
  return response;
}
