import { NextResponse } from 'next/server';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { processOrderRefund } from '@/lib/d2c/orders-service';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.refunds');
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const amountPaise = Math.round(Number(body?.amountInr || 0) * 100);
  const reason = String(body?.reason || '').trim();
  const cancelOrder = Boolean(body?.cancelOrder);

  const res = await processOrderRefund({
    orderId: decodeURIComponent(id),
    amountPaise,
    reason,
    cancelOrder,
    actor: {
      userId: auth.ctx.session.userId,
      name: auth.ctx.session.name,
      role: auth.ctx.session.role,
    },
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }
  return NextResponse.json({ ok: true, refundId: res.refundId });
}
