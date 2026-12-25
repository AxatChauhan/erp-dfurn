import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.logistics']);
  if (auth.errorResponse) return auth.errorResponse;

  const [schedule, partners, crew, vehicles] = await Promise.all([
    prisma.d2cOrder.findMany({
      where: { status: { in: ['confirmed', 'in_production', 'ready_to_ship', 'out_for_installation', 'installed'] } },
      take: 100,
      orderBy: [{ installDate: 'asc' }, { placedAt: 'desc' }],
      include: {
        lines: { take: 2, select: { title: true, qty: true } },
        installAssignment: true,
      },
    }),
    prisma.d2cLogisticsPartner.findMany({ orderBy: { name: 'asc' } }),
    prisma.d2cLogisticsCrew.findMany({ orderBy: { name: 'asc' } }),
    prisma.d2cLogisticsVehicle.findMany({ orderBy: { number: 'asc' } }),
  ]);

  return NextResponse.json({ ok: true, schedule, partners, crew, vehicles });
}

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.logistics');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind) {
    return NextResponse.json({ error: 'kind is required.' }, { status: 400 });
  }

  if (body.kind === 'partner') {
    const partner = await prisma.d2cLogisticsPartner.create({
      data: {
        name: String(body.name || '').trim(),
        kind: body.partnerKind === 'transport' ? 'transport' : 'install',
        covers: String(body.covers || '').trim(),
        rate: String(body.rate || '').trim(),
        contact: String(body.contact || '').trim(),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Logistics',
      action: `Added partner ${partner.name}`,
      entity: 'partner',
      entityId: partner.id,
    });
    return NextResponse.json({ ok: true, partner }, { status: 201 });
  }

  if (body.kind === 'crew') {
    const member = await prisma.d2cLogisticsCrew.create({
      data: {
        name: String(body.name || '').trim(),
        role: String(body.role || 'both'),
        mobile: String(body.mobile || '').trim(),
        partnerId: body.partnerId ? String(body.partnerId) : null,
        licence: String(body.licence || '').trim(),
        licenceTo: body.licenceTo ? String(body.licenceTo) : null,
        areas: String(body.areas || '').trim(),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Logistics',
      action: `Added crew member ${member.name}`,
      entity: 'crew',
      entityId: member.id,
    });
    return NextResponse.json({ ok: true, member }, { status: 201 });
  }

  if (body.kind === 'vehicle') {
    const vehicle = await prisma.d2cLogisticsVehicle.create({
      data: {
        number: String(body.number || '').toUpperCase().trim(),
        kind: String(body.vehicleKind || '').trim(),
        fits: String(body.fits || '').trim(),
        insuranceTo: body.insuranceTo ? String(body.insuranceTo) : null,
        pucTo: body.pucTo ? String(body.pucTo) : null,
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Logistics',
      action: `Added vehicle ${vehicle.number}`,
      entity: 'vehicle',
      entityId: vehicle.id,
    });
    return NextResponse.json({ ok: true, vehicle }, { status: 201 });
  }

  if (body.kind === 'assign') {
    const orderId = String(body.orderId || '');
    const assignment = await prisma.d2cInstallAssignment.upsert({
      where: { orderId },
      create: {
        orderId,
        crewIds: Array.isArray(body.crewIds) ? body.crewIds.map(String) : [],
        vehicleId: body.vehicleId ? String(body.vehicleId) : null,
        partnerId: body.partnerId ? String(body.partnerId) : null,
      },
      update: {
        crewIds: Array.isArray(body.crewIds) ? body.crewIds.map(String) : [],
        vehicleId: body.vehicleId ? String(body.vehicleId) : null,
        partnerId: body.partnerId ? String(body.partnerId) : null,
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Logistics',
      action: `Assigned install crew/vehicle to ${orderId}`,
      entity: 'install',
      entityId: orderId,
    });
    return NextResponse.json({ ok: true, assignment });
  }

  return NextResponse.json({ error: 'Unknown logistics kind.' }, { status: 400 });
}
