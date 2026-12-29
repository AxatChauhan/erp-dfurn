import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { ensureDefaultProcessesSeeded } from '@/lib/products/default-processes';

export async function GET(req: Request) {
  const { errorResponse } = await requireAnyPermissionApi(req, ['products.catalogue', 'products.processes']);
  if (errorResponse) return errorResponse;

  await ensureDefaultProcessesSeeded();

  const { searchParams } = new URL(req.url);
  const deptId = searchParams.get('departmentId');
  const activeOnly = searchParams.get('activeOnly') === '1';

  const [processes, departments] = await Promise.all([
    prisma.manufacturingProcess.findMany({
      where: {
        ...(deptId ? { departmentId: deptId } : {}),
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: { department: { select: { id: true, name: true, code: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.department.findMany({
      where: { isProduction: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    }),
  ]);

  return NextResponse.json({ ok: true, processes, departments });
}

export async function POST(req: Request) {
  const { errorResponse } = await requireAnyPermissionApi(req, ['products.processes', 'products.edit']);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => null);
  const name = String(body?.name || '').trim();
  const departmentId = String(body?.departmentId || '').trim();
  const code = String(body?.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-');

  if (!name || !departmentId) {
    return NextResponse.json(
      { ok: false, error: 'Process name and department are required.' },
      { status: 400 }
    );
  }

  const finalCode =
    code || `PRC-${Date.now().toString(36).toUpperCase().slice(-5)}`;

  try {
    const created = await prisma.manufacturingProcess.create({
      data: {
        code: finalCode,
        name,
        departmentId,
        categoryTag: String(body?.categoryTag || 'General').trim(),
        defaultMinutes: Math.max(0, Math.round(Number(body?.defaultMinutes ?? 30))),
        laborCostInr: Math.max(0, Number(body?.laborCostInr ?? 150)),
        energyCostInr: Math.max(0, Number(body?.energyCostInr ?? 25)),
        description: String(body?.description || '').trim(),
        sortOrder: Number.isFinite(Number(body?.sortOrder)) ? Number(body.sortOrder) : 100,
        isActive: body?.isActive !== false,
      },
      include: { department: { select: { id: true, name: true, code: true } } },
    });
    return NextResponse.json({ ok: true, process: created }, { status: 201 });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { ok: false, error: `Process code ${finalCode} already exists.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: 'Could not create process.' }, { status: 500 });
  }
}
