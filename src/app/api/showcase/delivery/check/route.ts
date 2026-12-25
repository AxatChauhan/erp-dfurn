import { NextResponse } from 'next/server';
import { checkDeliveryForPincode } from '@/lib/d2c/checkout-service';
import {
  checkShowcaseRateLimit,
  extractClientIp,
} from '@/lib/d2c/customer-session-server';

export async function GET(req: Request) {
  const ip = extractClientIp(req);
  if (!(await checkShowcaseRateLimit('delivery_check', ip, 60))) {
    return NextResponse.json({ error: 'Too many pincode checks. Please wait a minute.' }, { status: 429 });
  }
  const url = new URL(req.url);
  const pin = url.searchParams.get('pin') || '';
  const data = await checkDeliveryForPincode(pin);
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const ip = extractClientIp(req);
  if (!(await checkShowcaseRateLimit('delivery_check', ip, 60))) {
    return NextResponse.json({ error: 'Too many pincode checks. Please wait a minute.' }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const pin = String(body?.pincode || body?.pin || '');
  const data = await checkDeliveryForPincode(pin);
  return NextResponse.json(data);
}
