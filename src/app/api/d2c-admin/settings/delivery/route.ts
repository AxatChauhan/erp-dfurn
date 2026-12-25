import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.cms']);
  if (auth.errorResponse) return auth.errorResponse;

  const tiers = await prisma.d2cDeliveryTier.findMany({ orderBy: { sortOrder: 'asc' } });
  return NextResponse.json({ ok: true, tiers });
}

export async function PUT(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.cms');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.id) {
    return NextResponse.json({ error: 'Delivery tier id is required.' }, { status: 400 });
  }

  const cleanPins = Array.isArray(body.pincodes)
    ? Array.from(
        new Set(
          body.pincodes
            .map((p: unknown) => String(p).replace(/\D/g, '').slice(0, 6))
            .filter((p: string) => p.length === 6)
        )
      )
    : undefined;

  const tier = await prisma.d2cDeliveryTier.update({
    where: { id: String(body.id) },
    data: {
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.note !== undefined ? { note: String(body.note).trim() } : {}),
      ...(body.extraLeadDays !== undefined
        ? { extraLeadDays: Math.max(0, Math.round(Number(body.extraLeadDays))) }
        : {}),
      ...(body.deliveryFeeInr !== undefined
        ? { deliveryFeePaise: Math.max(0, Math.round(Number(body.deliveryFeeInr) * 100)) }
        : {}),
      ...(cleanPins !== undefined ? { pincodes: cleanPins as string[] } : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
    },
  });

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Settings',
    action: `Updated delivery tier ${tier.name} (${tier.pincodes.length} pincodes)`,
    entity: 'setting',
    entityId: tier.id,
  });

  return NextResponse.json({ ok: true, tier });
}
