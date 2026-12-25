import { NextResponse } from 'next/server';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';

export async function GET() {
  const customer = await getAuthenticatedD2cCustomer().catch(() => null);
  if (!customer) {
    return NextResponse.json(
      { customer: null },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      customer: {
        id: customer.id,
        mobile: customer.mobile,
        name: customer.name,
        email: customer.email,
        buyerGstin: customer.buyerGstin,
        addresses: customer.addresses,
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
