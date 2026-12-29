import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { logD2cAudit } from './audit';
import { getInventorySnapshot } from './inventory-service';
import { sendD2cEmail, sendD2cSms } from './notify-service';
import { releaseOrderMaterialReservationsTx } from '@/lib/inventory/bom-explosion';
import {
  buildDocumentSnapshot,
  currentFinancialYearIst,
  mapErpJobStatusToD2cStage,
  validateOrderTransition,
  validateRefundAuthority,
} from './order-rules';

type TxClient = Prisma.TransactionClient;

const DOC_PREFIX: Record<'receipt' | 'invoice' | 'credit_note', string> = {
  receipt: 'DF/RCP',
  invoice: 'DF/INV',
  credit_note: 'DF/CRN',
};

export async function issueOrderDocumentTx(
  tx: TxClient,
  kind: 'receipt' | 'invoice' | 'credit_note',
  orderId: string,
  refundId?: string,
  overridePaise?: number
) {
  if (kind !== 'credit_note') {
    const existing = await tx.d2cDocument.findFirst({ where: { orderId, kind } });
    if (existing) return existing;
  }

  const [order, config] = await Promise.all([
    tx.d2cOrder.findUnique({ where: { id: orderId }, include: { lines: true } }),
    tx.d2cSiteConfig.findUnique({ where: { id: 'default' } }),
  ]);
  if (!order) throw new Error('Order not found');

  const fy = currentFinancialYearIst();
  const counter = await tx.d2cDocCounter.upsert({
    where: { kind_fy: { kind, fy } },
    create: { kind, fy, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  const docNumber = `${DOC_PREFIX[kind]}/${fy}/${String(counter.lastNumber).padStart(4, '0')}`;
  const addr = (order.addressSnapshotJson || {}) as Record<string, string>;
  const addressLine = [addr.line1, addr.landmark, addr.city, addr.state, addr.pincode]
    .filter(Boolean)
    .join(', ');

  const totalPaise = overridePaise ?? order.totalPaise;
  const snapshot = buildDocumentSnapshot({
    kind,
    orderId: order.id,
    customerName: order.customerName,
    mobile: order.mobile,
    buyerGstin: order.buyerGstin,
    sellerLegalName: config?.sellerLegalName || "D'furn Modular Systems",
    sellerGstin: config?.sellerGstin || 'UNREGISTERED',
    sellerStateCode: config?.sellerStateCode || '24',
    sellerAddress: config?.sellerAddress || 'Ahmedabad, Gujarat',
    buyerStateCode: order.stateCode,
    addressLine,
    totalPaise,
    lines: order.lines.map((l) => ({
      title: l.title,
      hsnCode: l.hsnCode,
      qty: l.qty,
      linePaise: l.linePaise,
      shadeName: l.shadeName,
      sizeLabel: l.sizeLabel,
    })),
  });

  return tx.d2cDocument.create({
    data: {
      number: docNumber,
      kind,
      orderId: order.id,
      refundId: refundId ?? null,
      fy,
      snapshotJson: snapshot as unknown as object,
    },
  });
}

export async function syncOrderToErpJobTx(tx: TxClient, orderId: string) {
  const order = await tx.d2cOrder.findUnique({
    where: { id: orderId },
    include: { lines: true },
  });
  if (!order) throw new Error('Order not found');
  if (order.erpJobOrderId) {
    return { clientId: order.erpClientId, jobOrderId: order.erpJobOrderId };
  }

  let clientId = order.erpClientId;
  if (!clientId) {
    const e164 = order.mobile.startsWith('+') ? order.mobile : `+91${order.mobile}`;
    const existingClient = await tx.client.findFirst({
      where: {
        OR: [
          { phones: { array_contains: [e164] } },
          { name: order.customerName },
        ],
      },
      select: { id: true },
    });

    if (existingClient) {
      clientId = existingClient.id;
    } else {
      const fy = currentFinancialYearIst();
      const addr = (order.addressSnapshotJson || {}) as Record<string, string>;
      const count = await tx.client.count({ where: { businessMode: 'B2C' } });
      const clientCode = `DF/C/B2C/${String(count + 1).padStart(5, '0')}`;
      const createdClient = await tx.client.create({
        data: {
          clientCode,
          clientType: order.buyerGstin ? 'Business' : 'Individual',
          businessMode: order.buyerGstin ? 'B2B' : 'B2C',
          name: order.customerName || `D2C Buyer ${order.mobile}`,
          contactPerson: order.customerName,
          emails: order.customerEmail ? [order.customerEmail] : [],
          phones: [e164],
          addresses: [
            {
              id: crypto.randomUUID(),
              addressLine1: addr.line1 || '',
              addressLine2: addr.landmark || '',
              city: addr.city || '',
              state: addr.state || '',
              pincode: addr.pincode || '',
              country: 'India',
              isBilling: true,
            },
          ],
          sourceCategory: 'WEBSITE',
          sourceName: `D2C Order ${order.id}`,
          taxId: order.buyerGstin || null,
          state: addr.state || null,
          country: 'India',
          countryIso2: 'IN',
        },
      });
      clientId = createdClient.id;
    }
  }

  const fy = currentFinancialYearIst();
  const joCount = await tx.jobOrder.count();
  let jobOrder = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const jobNumber = `DF/JO/${fy}/${String(joCount + 1 + attempt).padStart(5, '0')}`;
    try {
      jobOrder = await tx.jobOrder.create({
        data: {
          jobNumber,
          clientId,
          orderTypeName: 'D2C Storefront Order',
          status: 'In Progress',
          poNumber: order.id,
          billingCurrency: 'INR',
          grandTotal: Math.round(order.totalPaise / 100),
          boqLines: order.lines.map((l) => ({
            name: `${l.title} (${l.sizeLabel} · ${l.shadeName})`,
            quantity: l.qty,
            unit: 'Nos',
            lineTotal: Math.round(l.linePaise / 100),
            refId: l.productId || l.slug,
          })),
        },
      });
      break;
    } catch {
      // Retry on P2002 collision
    }
  }

  if (jobOrder) {
    await tx.d2cOrder.update({
      where: { id: order.id },
      data: { erpClientId: clientId, erpJobOrderId: jobOrder.id },
    });
  }

  return { clientId, jobOrderId: jobOrder?.id ?? null };
}

export async function advanceD2cOrderStatus(
  orderId: string,
  toStatus: string,
  actor: { userId: string; name: string }
) {
  const order = await prisma.d2cOrder.findUnique({
    where: { id: orderId },
    include: { lines: true },
  });
  if (!order) return { ok: false as const, status: 404, error: 'Order not found.' };

  const guard = validateOrderTransition(order, toStatus);
  if (!guard.ok) return { ok: false as const, status: 400, error: guard.error };

  const stageStepMap: Record<string, number> = {
    confirmed: 1,
    in_production: 2,
    ready_to_ship: 4,
    out_for_installation: 5,
    installed: 6,
  };
  const nextStageIdx = stageStepMap[toStatus] ?? 1;

  const snap = toStatus === 'out_for_installation' ? await getInventorySnapshot() : null;
  const stockBySku = new Map((snap?.rows ?? []).map((r) => [r.sku, r.inStock]));

  await prisma.$transaction(async (tx) => {
    await tx.d2cOrder.update({
      where: { id: orderId },
      data: { status: toStatus },
    });
    await tx.d2cOrderLine.updateMany({
      where: { orderId },
      data: { currentStageIndex: nextStageIdx },
    });

    if (order.erpJobOrderId) {
      const erpStatusMap: Record<string, { status: string; productionStatus: string }> = {
        confirmed: { status: 'In Progress', productionStatus: 'Planned' },
        in_production: { status: 'In Progress', productionStatus: 'In Production' },
        ready_to_ship: { status: 'In Progress', productionStatus: 'Ready for Dispatch' },
        out_for_installation: { status: 'In Progress', productionStatus: 'Out for Delivery' },
        installed: { status: 'Completed', productionStatus: 'Completed' },
      };
      const mapped = erpStatusMap[toStatus];
      if (mapped) {
        await tx.jobOrder.update({
          where: { id: order.erpJobOrderId },
          data: mapped,
        });
      }
    }

    if (toStatus === 'out_for_installation') {
      await issueOrderDocumentTx(tx, 'invoice', orderId);
      for (const l of order.lines) {
        const sku = `${l.slug.toUpperCase()}-${l.sizeCode.toUpperCase()}-${l.isOwnFabric ? 'OWN' : l.shadeCode || ''}`;
        const available = stockBySku.get(sku) ?? 0;
        if (available >= l.qty && l.productId) {
          await tx.d2cStockEntry.create({
            data: {
              sku,
              productId: l.productId,
              sizeCode: l.sizeCode,
              shadeCode: l.shadeCode || 'OWN',
              qty: -l.qty,
              unitCostPaise: 0,
              sourceType: 'ORDER_DISPATCH',
              referenceId: orderId,
              note: `Dispatched for order ${orderId}`,
              createdById: actor.userId,
              createdByName: actor.name,
            },
          });
        } else {
          await tx.d2cOrderNote.create({
            data: {
              orderId,
              authorId: actor.userId,
              authorName: actor.name,
              text: `MTO dispatch (${sku}): no FG inward entry to deduct.`,
            },
          });
        }
      }
    }
  });

  await logD2cAudit({
    actorUserId: actor.userId,
    actorName: actor.name,
    area: 'Orders',
    action: `Moved order ${orderId} from ${order.status} to ${toStatus}`,
    entity: 'order',
    entityId: orderId,
    before: { status: order.status },
    after: { status: toStatus },
  });

  if (toStatus === 'ready_to_ship') {
    await sendD2cSms(order.mobile, 'order_ready', { order: order.id });
  } else if (toStatus === 'out_for_installation') {
    await sendD2cSms(order.mobile, 'install_scheduled', {
      order: order.id,
      day: order.installDate || 'Scheduled',
      time: order.installTime || '',
    });
    await sendD2cEmail({
      to: order.customerEmail,
      subject: `Tax Invoice & Dispatch Update for ${order.id}`,
      text: `Your D'furn order ${order.id} is out for installation.`,
    });
  }

  return { ok: true as const };
}

export async function triggerRazorpayRefund(
  gatewayPaymentId: string,
  amountPaise: number,
  notes: Record<string, string>
): Promise<{ id: string; status: string }> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    return { id: `sandbox_rfnd_${Date.now()}`, status: 'processed' };
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(gatewayPaymentId)}/refund`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: amountPaise, notes }),
      signal: AbortSignal.timeout(12000),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.description || 'Razorpay refund call failed');
  }
  return { id: String(data.id), status: String(data.status || 'pending') };
}

export async function processOrderRefund(input: {
  orderId: string;
  amountPaise: number;
  reason: string;
  cancelOrder?: boolean;
  actor: { userId: string; name: string; role: string };
}) {
  const guard = validateRefundAuthority(input.actor.role, input.amountPaise);
  if (!guard.ok) return guard;

  const order = await prisma.d2cOrder.findUnique({
    where: { id: input.orderId },
    include: { payments: true },
  });
  if (!order) return { ok: false as const, status: 404, error: 'Order not found.' };

  const refundablePaise = Math.max(0, order.paidPaise - order.refundedPaise);
  if (input.amountPaise > refundablePaise) {
    return {
      ok: false as const,
      status: 400,
      error: `Requested refund exceeds refundable balance (${refundablePaise} paise).`,
    };
  }

  const paidPayment = order.payments.find(
    (p) => p.status === 'paid' || p.status === 'amount_mismatch' || p.status === 'late'
  );
  if (!paidPayment?.gatewayPaymentId) {
    return { ok: false as const, status: 400, error: 'No captured gateway payment found on this order.' };
  }

  const refundRow = await prisma.d2cRefund.create({
    data: {
      orderId: order.id,
      gatewayPaymentId: paidPayment.gatewayPaymentId,
      amountPaise: input.amountPaise,
      status: 'pending',
      reason: input.reason.trim() || 'Staff refund',
      initiatedById: input.actor.userId,
    },
  });

  try {
    const gw = await triggerRazorpayRefund(paidPayment.gatewayPaymentId, input.amountPaise, {
      order: order.id,
      refund: refundRow.id,
    });
    const finalStatus = gw.status === 'processed' ? 'processed' : 'pending';

    await prisma.$transaction(async (tx) => {
      await tx.d2cRefund.update({
        where: { id: refundRow.id },
        data: { gatewayRefundId: gw.id, status: finalStatus },
      });
      await tx.d2cOrder.update({
        where: { id: order.id },
        data: {
          refundedPaise: { increment: input.amountPaise },
          ...(input.cancelOrder
            ? { status: 'cancelled', cancelledAt: new Date(), cancelReason: input.reason }
            : {}),
        },
      });
      await issueOrderDocumentTx(tx, 'credit_note', order.id, refundRow.id, input.amountPaise);
      if (input.cancelOrder) {
        await releaseOrderMaterialReservationsTx(tx, order.id, 'Order refunded & cancelled');
      }
    });
  } catch (err) {
    await prisma.d2cRefund.update({
      where: { id: refundRow.id },
      data: { status: 'failed' },
    });
    return {
      ok: false as const,
      status: 502,
      error: err instanceof Error ? err.message : 'Refund failed at payment gateway.',
    };
  }

  await logD2cAudit({
    actorUserId: input.actor.userId,
    actorName: input.actor.name,
    area: 'Orders',
    action: `Issued refund of ₹${Math.round(input.amountPaise / 100)} on ${order.id}`,
    entity: 'refund',
    entityId: refundRow.id,
    after: { orderId: order.id, amountPaise: input.amountPaise, reason: input.reason },
  });

  return { ok: true as const, refundId: refundRow.id };
}

export async function syncErpJobToD2cOrders(jobOrderId: string) {
  const job = await prisma.jobOrder.findUnique({
    where: { id: jobOrderId },
    include: { d2cOrders: true },
  });
  if (!job || job.d2cOrders.length === 0) return { synced: 0 };

  const mapped = mapErpJobStatusToD2cStage({
    status: job.status,
    productionStatus: job.productionStatus,
  });

  let synced = 0;
  for (const ord of job.d2cOrders) {
    if (ord.status === 'cancelled' || ord.status === mapped.d2cStatus) continue;
    await prisma.$transaction(async (tx) => {
      await tx.d2cOrder.update({
        where: { id: ord.id },
        data: { status: mapped.d2cStatus },
      });
      await tx.d2cOrderLine.updateMany({
        where: { orderId: ord.id },
        data: { currentStageIndex: mapped.stageIndex },
      });
    });
    synced++;
    const cleanMobile = ord.mobile.replace(/\D/g, '').slice(-10);
    if (mapped.d2cStatus === 'ready_to_ship') {
      await sendD2cSms(cleanMobile, 'order_ready', { order: ord.id });
    }
  }
  return { synced };
}
