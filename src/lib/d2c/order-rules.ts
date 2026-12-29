import { calculateGstSplit, type GstSplit } from './pricing-engine';

export const D2C_ORDER_STATUSES = [
  'awaiting_payment',
  'confirmed',
  'in_production',
  'ready_to_ship',
  'out_for_installation',
  'installed',
  'cancelled',
] as const;

export type D2cOrderStatus = (typeof D2C_ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<D2cOrderStatus, string> = {
  awaiting_payment: 'Awaiting Payment',
  confirmed: 'Confirmed',
  in_production: 'In Production',
  ready_to_ship: 'Ready to Ship',
  out_for_installation: 'Out for Installation',
  installed: 'Installed',
  cancelled: 'Cancelled',
};

const NEXT_STATUS: Partial<Record<D2cOrderStatus, D2cOrderStatus>> = {
  confirmed: 'in_production',
  in_production: 'ready_to_ship',
  ready_to_ship: 'out_for_installation',
  out_for_installation: 'installed',
};

export function getNextOrderStatus(status: string): D2cOrderStatus | null {
  return NEXT_STATUS[status as D2cOrderStatus] ?? null;
}

export function validateOrderTransition(
  order: { status: string; flag: string | null },
  toStatus: string
): { ok: true } | { ok: false; error: string } {
  if (order.flag) {
    return {
      ok: false,
      error: 'Order is flagged for payment review. Mark it checked before moving its status.',
    };
  }
  if (order.status === 'cancelled' || order.status === 'installed') {
    return { ok: false, error: `Cannot transition order from ${order.status}.` };
  }
  const expected = getNextOrderStatus(order.status);
  if (expected !== toStatus) {
    return {
      ok: false,
      error: `Invalid transition from ${order.status} to ${toStatus}. Expected ${expected || 'none'}.`,
    };
  }
  return { ok: true };
}

export const NON_SUPER_ADMIN_REFUND_CAP_PAISE = 500_000; // ₹5,000

export function validateRefundAuthority(
  role: string,
  amountPaise: number
): { ok: true } | { ok: false; status: number; error: string } {
  if (amountPaise <= 0) {
    return { ok: false, status: 400, error: 'Refund amount must be positive.' };
  }
  if (role !== 'SUPER_ADMIN' && amountPaise > NON_SUPER_ADMIN_REFUND_CAP_PAISE) {
    return {
      ok: false,
      status: 403,
      error: 'Refunds above ₹5,000 require SUPER_ADMIN authorization.',
    };
  }
  return { ok: true };
}

export function currentFinancialYearIst(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + 330 * 60_000);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1;
  const startYear = month < 4 ? year - 1 : year;
  return `${String(startYear).slice(-2)}-${String(startYear + 1).slice(-2)}`;
}

export interface DocumentSnapshot {
  kind: 'receipt' | 'invoice' | 'credit_note';
  orderId: string;
  issuedAtIso: string;
  seller: {
    legalName: string;
    gstin: string;
    stateCode: string;
    address: string;
  };
  buyer: {
    name: string;
    mobile: string;
    gstin: string | null;
    stateCode: string;
    addressLine: string;
  };
  lines: Array<{
    title: string;
    hsnCode: string;
    qty: number;
    linePaise: number;
    shadeName: string;
    sizeLabel: string;
    gst: GstSplit;
  }>;
  gst: GstSplit;
  totalPaise: number;
}

export function buildDocumentSnapshot(input: {
  kind: 'receipt' | 'invoice' | 'credit_note';
  orderId: string;
  customerName: string;
  mobile: string;
  buyerGstin: string | null;
  sellerLegalName: string;
  sellerGstin: string;
  sellerStateCode: string;
  sellerAddress: string;
  buyerStateCode: string;
  addressLine: string;
  totalPaise: number;
  lines: Array<{
    title: string;
    hsnCode: string;
    qty: number;
    linePaise: number;
    shadeName: string;
    sizeLabel: string;
  }>;
}): DocumentSnapshot {
  const clean = (s: string) => s.replaceAll('\u2014', '·').trim();
  const gst = calculateGstSplit(input.totalPaise, input.sellerStateCode, input.buyerStateCode);

  return {
    kind: input.kind,
    orderId: input.orderId,
    issuedAtIso: new Date().toISOString(),
    seller: {
      legalName: clean(input.sellerLegalName),
      gstin: clean(input.sellerGstin || 'UNREGISTERED'),
      stateCode: input.sellerStateCode,
      address: clean(input.sellerAddress),
    },
    buyer: {
      name: clean(input.customerName),
      mobile: input.mobile,
      gstin: input.buyerGstin ? clean(input.buyerGstin) : null,
      stateCode: input.buyerStateCode,
      addressLine: clean(input.addressLine),
    },
    lines: input.lines.map((l) => ({
      title: clean(l.title),
      hsnCode: l.hsnCode || '9403',
      qty: l.qty,
      linePaise: l.linePaise,
      shadeName: clean(l.shadeName),
      sizeLabel: clean(l.sizeLabel),
      gst: calculateGstSplit(l.linePaise, input.sellerStateCode, input.buyerStateCode),
    })),
    gst,
    totalPaise: input.totalPaise,
  };
}

export function mapErpJobStatusToD2cStage(input: {
  status?: string | null;
  productionStatus?: string | null;
}): { d2cStatus: D2cOrderStatus; stageIndex: number } {
  const prod = String(input.productionStatus || '').toLowerCase();
  const job = String(input.status || '').toLowerCase();

  if (job === 'cancelled') {
    return { d2cStatus: 'cancelled', stageIndex: 0 };
  }
  if (job === 'completed' && prod === 'completed') {
    return { d2cStatus: 'installed', stageIndex: 6 };
  }
  if (prod.includes('out for delivery') || prod.includes('install')) {
    return { d2cStatus: 'out_for_installation', stageIndex: 5 };
  }
  if (prod.includes('ready')) {
    return { d2cStatus: 'ready_to_ship', stageIndex: 4 };
  }
  if (prod.includes('production') || prod.includes('progress')) {
    return { d2cStatus: 'in_production', stageIndex: 2 };
  }
  return { d2cStatus: 'confirmed', stageIndex: 1 };
}
