import type { OrderMaterialEvaluation } from '../inventory/bom-rules';

export interface OrderArrivalAlertPayload {
  kind: 'D2C_ORDER_ARRIVED' | 'LOW_STOCK_ALERT';
  title: string;
  body: string;
  href: string;
}

export function buildOrderArrivalAlertPayload(input: {
  orderId: string;
  customerName: string;
  totalPaise: number;
  evaluation: OrderMaterialEvaluation;
}): OrderArrivalAlertPayload {
  const { orderId, customerName, totalPaise, evaluation } = input;
  const totalInr = Math.round(totalPaise / 100).toLocaleString('en-IN');
  const shortages = evaluation.materialsRequired.filter((m) => m.needsOrder);
  const lowOnly = evaluation.materialsRequired.filter((m) => !m.needsOrder && m.belowReorder);

  const kind: OrderArrivalAlertPayload['kind'] =
    shortages.length > 0 || lowOnly.length > 0 ? 'LOW_STOCK_ALERT' : 'D2C_ORDER_ARRIVED';

  const title =
    shortages.length > 0
      ? `New D2C Order ${orderId} · ${shortages.length} shortage${shortages.length === 1 ? '' : 's'} to order`
      : lowOnly.length > 0
        ? `New D2C Order ${orderId} · ${lowOnly.length} material${lowOnly.length === 1 ? '' : 's'} low stock`
        : `New D2C Order ${orderId} · All materials in stock`;

  const lines: string[] = [
    `${customerName} · ₹${totalInr} · FG covered: ${evaluation.fgCoveredUnits} · MTO: ${evaluation.mtoUnits}`,
  ];

  if (shortages.length > 0) {
    const list = shortages
      .slice(0, 5)
      .map((m) => `${m.name} (short ${m.shortageQty} ${m.uom}, order ${m.recommendedOrderQty} ${m.uom})`)
      .join('; ');
    lines.push(`Order: ${list}`);
  }

  if (lowOnly.length > 0) {
    const list = lowOnly
      .slice(0, 4)
      .map((m) => `${m.name} (${m.remainingAfter} ${m.uom} left <= reorder ${m.reorderLevel})`)
      .join('; ');
    lines.push(`Low stock: ${list}`);
  }

  if (evaluation.unmappedLines.length > 0) {
    lines.push(`Unmapped BOM items: ${evaluation.unmappedLines.map((u) => u.sku).join(', ')}`);
  }

  return {
    kind,
    title,
    body: lines.join(' | '),
    href: `/d2c/orders/${encodeURIComponent(orderId)}`,
  };
}
