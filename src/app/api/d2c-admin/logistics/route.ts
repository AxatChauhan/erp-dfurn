import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';
import {
  assignInstallResources,
  getLogisticsBoardData,
  reportInstallationSnag,
  rescheduleOrderInstallation,
  updateInstallExecution,
} from '@/lib/d2c/logistics-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.logistics']);
  if (auth.errorResponse) return auth.errorResponse;

  const data = await getLogisticsBoardData();
  return NextResponse.json({ ok: true, ...data });
}

export async function POST(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.logistics');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind) {
    return NextResponse.json({ error: 'kind is required.' }, { status: 400 });
  }

  if (body.kind === 'partner') {
    const name = String(body.name || '').trim();
    if (!name) return NextResponse.json({ error: 'Partner name is required.' }, { status: 400 });
    const partner = await prisma.d2cLogisticsPartner.create({
      data: {
        name,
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
    const name = String(body.name || '').trim();
    if (!name) return NextResponse.json({ error: 'Crew member name is required.' }, { status: 400 });
    const member = await prisma.d2cLogisticsCrew.create({
      data: {
        name,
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
    const number = String(body.number || '').toUpperCase().trim();
    if (!number) return NextResponse.json({ error: 'Vehicle number is required.' }, { status: 400 });
    const existing = await prisma.d2cLogisticsVehicle.findUnique({ where: { number } });
    if (existing) {
      return NextResponse.json({ error: `Vehicle ${number} already exists.` }, { status: 409 });
    }
    const vehicle = await prisma.d2cLogisticsVehicle.create({
      data: {
        number,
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
    if (!orderId) return NextResponse.json({ error: 'orderId is required.' }, { status: 400 });
    const assignment = await assignInstallResources({
      orderId,
      crewIds: Array.isArray(body.crewIds) ? body.crewIds.map(String) : [],
      vehicleId: body.vehicleId ? String(body.vehicleId) : null,
      partnerId: body.partnerId ? String(body.partnerId) : null,
      actor: { userId: auth.ctx.session.userId, name: auth.ctx.session.name },
    });
    return NextResponse.json({ ok: true, assignment });
  }

  return NextResponse.json({ error: 'Unknown logistics kind.' }, { status: 400 });
}

export async function PATCH(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.logistics');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind) {
    return NextResponse.json({ error: 'kind is required.' }, { status: 400 });
  }

  if (body.kind === 'crew') {
    const id = String(body.id || '');
    if (!id) return NextResponse.json({ error: 'Crew id is required.' }, { status: 400 });
    const member = await prisma.d2cLogisticsCrew.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.role !== undefined ? { role: String(body.role) } : {}),
        ...(body.mobile !== undefined ? { mobile: String(body.mobile).trim() } : {}),
        ...(body.partnerId !== undefined ? { partnerId: body.partnerId ? String(body.partnerId) : null } : {}),
        ...(body.licence !== undefined ? { licence: String(body.licence).trim() } : {}),
        ...(body.licenceTo !== undefined ? { licenceTo: body.licenceTo ? String(body.licenceTo) : null } : {}),
        ...(body.areas !== undefined ? { areas: String(body.areas).trim() } : {}),
        ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Logistics',
      action: `Updated crew ${member.name}`,
      entity: 'crew',
      entityId: member.id,
    });
    return NextResponse.json({ ok: true, member });
  }

  if (body.kind === 'vehicle') {
    const id = String(body.id || '');
    if (!id) return NextResponse.json({ error: 'Vehicle id is required.' }, { status: 400 });
    const vehicle = await prisma.d2cLogisticsVehicle.update({
      where: { id },
      data: {
        ...(body.number !== undefined ? { number: String(body.number).toUpperCase().trim() } : {}),
        ...(body.vehicleKind !== undefined ? { kind: String(body.vehicleKind).trim() } : {}),
        ...(body.fits !== undefined ? { fits: String(body.fits).trim() } : {}),
        ...(body.insuranceTo !== undefined ? { insuranceTo: body.insuranceTo ? String(body.insuranceTo) : null } : {}),
        ...(body.pucTo !== undefined ? { pucTo: body.pucTo ? String(body.pucTo) : null } : {}),
        ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Logistics',
      action: `Updated vehicle ${vehicle.number}`,
      entity: 'vehicle',
      entityId: vehicle.id,
    });
    return NextResponse.json({ ok: true, vehicle });
  }

  if (body.kind === 'partner') {
    const id = String(body.id || '');
    if (!id) return NextResponse.json({ error: 'Partner id is required.' }, { status: 400 });
    const partner = await prisma.d2cLogisticsPartner.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.partnerKind !== undefined ? { kind: body.partnerKind === 'transport' ? 'transport' : 'install' } : {}),
        ...(body.covers !== undefined ? { covers: String(body.covers).trim() } : {}),
        ...(body.rate !== undefined ? { rate: String(body.rate).trim() } : {}),
        ...(body.contact !== undefined ? { contact: String(body.contact).trim() } : {}),
        ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Logistics',
      action: `Updated partner ${partner.name}`,
      entity: 'partner',
      entityId: partner.id,
    });
    return NextResponse.json({ ok: true, partner });
  }

  if (body.kind === 'update_install') {
    const orderId = String(body.orderId || '');
    if (!orderId) return NextResponse.json({ error: 'orderId is required.' }, { status: 400 });
    const res = await updateInstallExecution({
      orderId,
      nextStatus: body.status ? String(body.status) : undefined,
      otpInput: body.otpInput !== undefined ? String(body.otpInput) : undefined,
      checklist: body.checklist,
      beforePhotoUrls: Array.isArray(body.beforePhotoUrls) ? body.beforePhotoUrls.map(String) : undefined,
      afterPhotoUrls: Array.isArray(body.afterPhotoUrls) ? body.afterPhotoUrls.map(String) : undefined,
      customerSignName: body.customerSignName !== undefined ? String(body.customerSignName) : undefined,
      customerRating: body.customerRating !== undefined ? Number(body.customerRating) : undefined,
      customerFeedback: body.customerFeedback !== undefined ? String(body.customerFeedback) : undefined,
      crewNotes: body.crewNotes !== undefined ? String(body.crewNotes) : undefined,
      snagNotes: body.snagNotes !== undefined ? String(body.snagNotes) : undefined,
      adminOverride: Boolean(body.adminOverride),
      actor: {
        userId: auth.ctx.session.userId,
        name: auth.ctx.session.name,
        role: auth.ctx.session.role,
      },
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json({ ok: true, assignment: res.assignment });
  }

  if (body.kind === 'reschedule') {
    const res = await rescheduleOrderInstallation({
      orderId: String(body.orderId || ''),
      installDate: String(body.installDate || ''),
      installTime: String(body.installTime || ''),
      reason: String(body.reason || ''),
      actor: { userId: auth.ctx.session.userId, name: auth.ctx.session.name },
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json({ ok: true });
  }

  if (body.kind === 'report_snag') {
    const res = await reportInstallationSnag({
      orderId: String(body.orderId || ''),
      topic: String(body.topic || 'Site Installation Snag'),
      snagNotes: String(body.snagNotes || ''),
      photoUrls: Array.isArray(body.photoUrls) ? body.photoUrls.map(String) : undefined,
      actor: { userId: auth.ctx.session.userId, name: auth.ctx.session.name },
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json({ ok: true, ticketCode: res.ticketCode });
  }

  return NextResponse.json({ error: 'Unknown logistics patch kind.' }, { status: 400 });
}

export async function DELETE(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.logistics');
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(req.url);
  const kind = url.searchParams.get('kind') || '';
  const id = url.searchParams.get('id') || '';
  if (!kind || !id) {
    return NextResponse.json({ error: 'kind and id query parameters are required.' }, { status: 400 });
  }

  if (kind === 'crew') {
    await prisma.d2cLogisticsCrew.delete({ where: { id } });
  } else if (kind === 'vehicle') {
    await prisma.d2cLogisticsVehicle.delete({ where: { id } });
  } else if (kind === 'partner') {
    await prisma.d2cLogisticsPartner.delete({ where: { id } });
  } else {
    return NextResponse.json({ error: 'Invalid delete kind.' }, { status: 400 });
  }

  await logD2cAudit({
    actorUserId: auth.ctx.session.userId,
    actorName: auth.ctx.session.name,
    area: 'Logistics',
    action: `Deleted ${kind} ${id}`,
    entity: kind as 'crew' | 'vehicle' | 'partner',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
