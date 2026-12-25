import crypto from 'node:crypto';

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  headerSignature: string | null | undefined,
  webhookSecret: string | null | undefined
): boolean {
  if (!headerSignature || !webhookSecret) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody, 'utf8')
    .digest('hex');

  const a = Buffer.from(headerSignature.trim(), 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

export type SettlementOutcome = 'paid' | 'amount_mismatch' | 'late';

export function evaluatePaymentSettlement(params: {
  expectedPaise: number;
  capturedPaise: number;
  orderStatus: string;
  expiresAt: Date;
  now?: Date;
}): SettlementOutcome {
  const now = params.now ?? new Date();
  if (params.orderStatus === 'expired' || params.expiresAt.getTime() < now.getTime()) {
    return 'late';
  }
  if (Math.round(params.capturedPaise) !== Math.round(params.expectedPaise)) {
    return 'amount_mismatch';
  }
  return 'paid';
}

export function generateD2cOrderId(sequenceNumber: number): string {
  return `DFW-${100000 + Math.max(1, Math.floor(sequenceNumber))}`;
}

export function assertSlotHasCapacity(bookedCount: number, perSlotCapacity: number): void {
  if (bookedCount >= perSlotCapacity) {
    throw new Error('SLOT_FULL');
  }
}

export function isUnpaidOrderExpired(
  order: { status: string; flag?: string | null; expiresAt: Date },
  now: Date = new Date()
): boolean {
  if (order.flag) return false;
  return (
    (order.status === 'awaiting_payment' || order.status === 'placed') &&
    order.expiresAt.getTime() < now.getTime()
  );
}
