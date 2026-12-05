import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { fetchLeadsData } from '@/lib/lead-engine/lead-service';
import { isManagerOrAdminRole } from '@/lib/lead-engine/lead-rules';
import LeadEngineClient from './LeadEngineClient';
import LeadEngineLoading from './loading';

async function LeadEngineDataLoader({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  await connection();
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect('/login');
  }

  const params = await searchParams;
  const canManage = isManagerOrAdminRole(session.role);

  const [leadsData, salespersons] = await Promise.all([
    fetchLeadsData(
      {
        category: params.category || null,
        segment: params.segment || null,
        zone: params.zone || params.area || null,
        tier: params.tier || null,
        corpItOnly: params.corpItOnly === 'true',
        bossPriorityOnly: params.bossPriorityOnly === 'true',
        aiPendingOnly: params.aiPendingOnly === 'true',
        status: params.status || null,
        sortBy: params.sortBy || null,
        search: params.search || null,
        assignedTo: params.assignedTo || null,
        page: params.page ? Number(params.page) : 1,
        limit: params.limit ? Number(params.limit) : 50,
      },
      session
    ),
    canManage
      ? prisma.employee.findMany({
          where: { isActive: true, user: { isNot: null } },
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            employeeCode: true,
            designation: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return (
    <LeadEngineClient
      initialLeads={leadsData.leads}
      initialPagination={leadsData.pagination}
      initialStatusTallies={leadsData.statusTallies}
      initialKpis={leadsData.kpis}
      initialActiveJob={leadsData.activeJob}
      initialSalespersons={salespersons}
      initialUserRole={session.role}
    />
  );
}

export default function LeadEnginePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  return (
    <Suspense fallback={<LeadEngineLoading />}>
      <LeadEngineDataLoader searchParams={searchParams} />
    </Suspense>
  );
}
