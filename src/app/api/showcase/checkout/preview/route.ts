import { NextResponse } from 'next/server';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';
import { normalizeIndianMobile } from '@/lib/d2c/customer-session';
import { previewD2cOrderPricing } from '@/lib/d2c/checkout-service';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const customer = await getAuthenticatedD2cCustomer().catch(() => null);
  const mobile =
    normalizeIndianMobile(String(body?.mobile || '')) ||
    (customer ? normalizeIndianMobile(customer.mobile) : null) ||
    undefined;

  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Cart is empty.' }, { status: 400 });
  }

  const preview = await previewD2cOrderPricing({
    items,
    pincode: body?.pincode ? String(body.pincode) : null,
    couponCode: body?.couponCode ? String(body.couponCode).trim() : null,
    mobile,
    stateCode: body?.stateCode ? String(body.stateCode) : null,
  });

  if (!preview.ok) {
    return NextResponse.json({ error: preview.error }, { status: preview.status });
  }

  return NextResponse.json(preview);
}
