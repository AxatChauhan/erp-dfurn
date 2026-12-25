import { NextResponse } from 'next/server';
import { D2C_CUSTOMER_SESSION_COOKIE } from '@/lib/d2c/customer-session';
import { buildCustomerSessionCookieOptions } from '@/lib/d2c/customer-session-server';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(D2C_CUSTOMER_SESSION_COOKIE, '', buildCustomerSessionCookieOptions(0));
  res.headers.set('Clear-Site-Data', '"cookies", "storage"');
  return res;
}
