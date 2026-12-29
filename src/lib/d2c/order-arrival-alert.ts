import { prisma } from '@/lib/prisma';
import {
  evaluateOrderRawMaterials,
  persistOrderMaterialCheckTx,
} from '@/lib/inventory/bom-explosion';
import { sendPushToAdmins } from '@/lib/telephony/admin-notifications';
import { buildOrderArrivalAlertPayload } from './order-arrival-rules';

export async function notifyOrderArrivalAndMaterialCheck(orderId: string): Promise<void> {
  const alreadyChecked = await prisma.d2cOrderMaterialCheck.findUnique({
    where: { orderId },
    select: { id: true },
  });
  if (alreadyChecked) return;

  const [order, evaluation] = await Promise.all([
    prisma.d2cOrder.findUnique({
      where: { id: orderId },
      select: { id: true, customerName: true, totalPaise: true },
    }),
    evaluateOrderRawMaterials(orderId),
  ]);

  if (!order || !evaluation) return;

  const alert = buildOrderArrivalAlertPayload({
    orderId: order.id,
    customerName: order.customerName,
    totalPaise: order.totalPaise,
    evaluation,
  });

  await prisma.$transaction(async (tx) => {
    await persistOrderMaterialCheckTx(tx, order.id, evaluation);
    await tx.erpInAppNotification.create({
      data: {
        roleTarget: 'INVENTORY',
        kind: alert.kind,
        title: alert.title,
        body: alert.body,
        href: alert.href,
        payloadJson: {
          orderId: order.id,
          shortageCount: evaluation.shortageCount,
          lowStockCount: evaluation.lowStockCount,
        },
      },
    });
  });

  await sendPushToAdmins('leadConverted', {
    title: alert.title,
    body: alert.body,
    data: {
      type: alert.kind,
      orderId: order.id,
      href: alert.href,
    },
  }).catch(() => {});
}
