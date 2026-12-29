import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAnyPermissionApi(req, ['products.processes', 'products.edit']);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: 'Invalid payload.' }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.departmentId !== undefined) data.departmentId = String(body.departmentId).trim();
  if (body.categoryTag !== undefined) data.categoryTag = String(body.categoryTag).trim();
  if (body.defaultMinutes !== undefined) data.defaultMinutes = Math.max(0, Math.round(Number(body.defaultMinutes)));
  if (body.laborCostInr !== undefined) data.laborCostInr = Math.max(0, Number(body.laborCostInr));
  if (body.energyCostInr !== undefined) data.energyCostInr = Math.max(0, Number(body.energyCostInr));
  if (body.description !== undefined) data.description = String(body.description).trim();
  if (body.sortOrder !== undefined) data.sortOrder = Math.round(Number(body.sortOrder));
  if (typeof body.isActive === 'boolean') data.isActive = body.isActive;

  try {
    const updated = await prisma.manufacturingProcess.update({
      where: { id },
      data,
      include: { department: { select: { id: true, name: true, code: true } } },
    });
    return NextResponse.json({ ok: true, process: updated });
  } catch {
    return NextResponse.json({ ok: false, error: 'Process not found.' }, { status: 404 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAnyPermissionApi(req, ['products.processes', 'products.edit']);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    await prisma.manufacturingProcess.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: 'Process not found.' }, { status: 404 });
  }
}
