import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import {
  D2C_CUSTOMER_SESSION_COOKIE,
  D2C_ORDER_ACCESS_COOKIE,
  isSessionKeyCurrent,
  signCustomerSessionToken,
  verifyCustomerSessionToken,
  verifyOrderAccessToken,
} from './customer-session';

export async function getAuthenticatedD2cCustomer() {
  const store = await cookies();
  const raw = store.get(D2C_CUSTOMER_SESSION_COOKIE)?.value;
  const payload = verifyCustomerSessionToken(raw);
  if (!payload) return null;

  const customer = await prisma.d2cCustomer.findUnique({
    where: { id: payload.customerId },
    include: {
      addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
    },
  });
  if (!customer || !isSessionKeyCurrent(payload, customer.sessionKey)) {
    return null;
  }
  return customer;
}

export function buildCustomerSessionCookieOptions(maxAgeSeconds = 30 * 24 * 60 * 60) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export function createCustomerSessionCookieValue(customer: {
  id: string;
  mobile: string;
  sessionKey: string;
}) {
  return signCustomerSessionToken({
    customerId: customer.id,
    mobile: customer.mobile,
    sessionKey: customer.sessionKey,
  });
}

export function extractClientIp(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local'
  );
}

export async function checkShowcaseRateLimit(
  form: string,
  ip: string,
  maxPerHour: number
): Promise<boolean> {
  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const recent = await prisma.d2cFormAttempt.count({
    where: { form, ip, createdAt: { gte: oneHourAgo } },
  });
  if (recent >= maxPerHour) {
    return false;
  }
  await prisma.d2cFormAttempt.create({ data: { form, ip } });
  return true;
}

export async function authorizeD2cOrderAccess(params: {
  orderId: string;
  orderCustomerId: string | null;
  orderMobile: string;
  req?: Request;
  explicitToken?: string | null;
}): Promise<{ authorized: boolean; isOwner: boolean }> {
  const customer = await getAuthenticatedD2cCustomer().catch(() => null);
  const cleanCust = customer?.mobile.replace(/\D/g, '').slice(-10);
  const cleanOrd = params.orderMobile.replace(/\D/g, '').slice(-10);
  const isOwner = Boolean(
    customer &&
      ((params.orderCustomerId && customer.id === params.orderCustomerId) ||
        (cleanCust && cleanCust === cleanOrd))
  );
  if (isOwner) {
    return { authorized: true, isOwner: true };
  }

  const store = await cookies();
  const cookieToken = store.get(D2C_ORDER_ACCESS_COOKIE)?.value;
  const headerToken = params.req?.headers.get('x-order-access-token');
  const queryToken = params.req
    ? new URL(params.req.url).searchParams.get('token')
    : null;

  const hasValidToken = [params.explicitToken, headerToken, queryToken, cookieToken].some((t) =>
    verifyOrderAccessToken(t, params.orderId)
  );
  return { authorized: hasValidToken, isOwner: false };
}
