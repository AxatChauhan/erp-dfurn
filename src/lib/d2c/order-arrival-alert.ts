import { prisma } from '@/lib/prisma';
import {
  evaluateOrderRawMaterials,
  persistOrderMaterialCheckTx,
} from '@/lib/inventory/bom-explosion';
import { sendPushToUsers } from '@/lib/telephony/fcm';
import { buildOrderArrivalAlertPayload } from './order-arrival-rules';

export async function notifyOrderArrivalAndMaterialCheck(orderId: string): Promise<void> {
  const alreadyChecked = await prisma.d2cOrderMaterialCheck.findUnique({
    where: { orderId },
    select: { id: true },
  });
  if (alreadyChecked) return;

  const [order, evaluation, recipients] = await Promise.all([
    prisma.d2cOrder.findUnique({
      where: { id: orderId },
      select: { id: true, customerName: true, totalPaise: true },
    }),
    evaluateOrderRawMaterials(orderId),
    prisma.user.findMany({
      where: { role: { in: ['SUPER_ADMIN', 'MANAGER', 'INVENTORY'] } },
      select: { id: true },
    }),
  ]);

  if (!order || !evaluation) return;

  const alert = buildOrderArrivalAlertPayload({
    orderId: order.id,
    customerName: order.customerName,
    totalPaise: order.totalPaise,
    evaluation,
  });

  const persisted = await prisma.$transaction(async (tx) => {
    const res = await persistOrderMaterialCheckTx(tx, order.id, evaluation);
    if (!res.created) return false;

    if (recipients.length > 0) {
      await tx.erpInAppNotification.createMany({
        data: recipients.map((u) => ({
          userId: u.id,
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
        })),
      });
    }
    return true;
  });

  if (!persisted) return;

  await sendPushToUsers(
    recipients.map((r) => r.id),
    {
      title: alert.title,
      body: alert.body,
      data: {
        type: alert.kind,
        orderId: order.id,
        href: alert.href,
        route: '/app/inventory',
      },
    }
  ).catch(() => {});
}
