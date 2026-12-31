import { prisma } from '@/lib/prisma';
import { requirePagePermission, hasPermission } from '@/lib/rbac/server-access';
import JobOrdersClient from '@/components/job-orders/JobOrdersClient';

export default async function JobOrdersPage() {
  const { permissions, session } = await requirePagePermission('jobOrders.view');
  const canEdit = hasPermission(permissions, 'jobOrders.edit');
  const isSuperAdmin = session.role === 'SUPER_ADMIN';

  const [jobOrders, clients, wonQuotes] = await Promise.all([
    prisma.jobOrder.findMany({
      take: 150,
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true, clientCode: true, phones: true } },
        quotation: { select: { id: true, quotationNumber: true, code: true } },
        enquiry: { select: { id: true, enquiryNumber: true } },
        d2cOrders: { select: { id: true, status: true, installDate: true, installTime: true } },
      },
    }),
    prisma.client.findMany({
      where: { isActive: true },
      take: 200,
      orderBy: { name: 'asc' },
      select: { id: true, name: true, clientCode: true },
    }),
    prisma.quotation.findMany({
      where: { status: { in: ['Converted', 'Approved'] } },
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true } },
        versions: {
          orderBy: { versionNo: 'desc' },
          take: 1,
          include: { items: true },
        },
      },
    }),
  ]);

  return (
    <JobOrdersClient
      initialJobOrders={JSON.parse(JSON.stringify(jobOrders))}
      clients={clients}
      wonQuotes={JSON.parse(JSON.stringify(wonQuotes))}
      canEdit={canEdit}
      isSuperAdmin={isSuperAdmin}
    />
  );
}
