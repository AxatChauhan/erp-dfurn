import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import { ensureDefaultProcessesSeeded } from '@/lib/products/default-processes';
import ProcessesMasterClient from '@/components/products/ProcessesMasterClient';

export default async function ManufacturingProcessesPage() {
  const { permissions } = await requireAnyPagePermission(['products.processes', 'products.catalogue']);
  const canEdit = hasPermission(permissions, 'products.processes') || hasPermission(permissions, 'products.edit');

  await ensureDefaultProcessesSeeded();

  const [processes, departments] = await Promise.all([
    prisma.manufacturingProcess.findMany({
      include: { department: { select: { id: true, name: true, code: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.department.findMany({
      where: { isProduction: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    }),
  ]);

  return (
    <ProcessesMasterClient
      initialProcesses={processes}
      departments={departments}
      canEdit={canEdit}
    />
  );
}
