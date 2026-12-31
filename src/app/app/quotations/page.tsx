import React, { Suspense } from 'react';
import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fetchQuotationsData } from '@/app/api/quotations/route';
import { requireMobileAppPageAccess, hasPermission } from '@/lib/rbac/server-access';
import MobileQuotationsClient from './MobileQuotationsClient';

export const instant = false;

function MobileQuotationsLoadingSkeleton() {
  return (
    <div className="space-y-3 p-1 animate-pulse">
      <div className="h-10 bg-gray-200/80 rounded-xl" />
      <div className="flex gap-2 overflow-x-hidden pt-1">
        <div className="h-7 w-14 bg-gray-200/80 rounded-full" />
        <div className="h-7 w-16 bg-gray-200/80 rounded-full" />
        <div className="h-7 w-20 bg-gray-200/80 rounded-full" />
        <div className="h-7 w-16 bg-gray-200/80 rounded-full" />
      </div>
      <div className="space-y-3 pt-2">
        <div className="h-28 bg-white rounded-2xl border border-gray-200/80 shadow-2xs" />
        <div className="h-28 bg-white rounded-2xl border border-gray-200/80 shadow-2xs" />
      </div>
    </div>
  );
}

async function MobileQuotationsDataLoader() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  if (!hasPermission(permissions, 'quotations.view')) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Quotations Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable Quotations permission.</p>
      </div>
    );
  }

  const canQueryWaitingEnquiries =
    session?.role === 'SUPER_ADMIN' ||
    (hasPermission(permissions, 'quotations.edit') && hasPermission(permissions, 'enquiries.view'));
  const waitingEnquiryOwnerOr =
    session?.role === 'SALES'
      ? [
          ...(session.employeeId ? [{ salespersonId: session.employeeId }] : []),
          ...(session.userId ? [{ enteredById: session.userId }] : []),
        ]
      : null;
  const shouldFetchWaitingEnquiries =
    canQueryWaitingEnquiries && (waitingEnquiryOwnerOr === null || waitingEnquiryOwnerOr.length > 0);

  const [data, qualifiedEnquiries] = await Promise.all([
    fetchQuotationsData({
      role: session?.role,
      employeeId: session?.employeeId,
      userId: session?.userId,
    }),
    shouldFetchWaitingEnquiries
      ? prisma.enquiry.findMany({
          where: {
            stage: 'Qualified',
            outcome: 'Open',
            ...(waitingEnquiryOwnerOr ? { OR: waitingEnquiryOwnerOr } : {}),
          },
          take: 60,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            enquiryNumber: true,
            client: { select: { name: true } },
            quotations: { select: { id: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const waitingEnquiries = qualifiedEnquiries
    .filter((e) => e.quotations.length === 0)
    .map((e) => ({ id: e.id, enquiryNumber: e.enquiryNumber, clientName: e.client?.name || 'Client' }));

  return (
    <MobileQuotationsClient
      initialQuotations={data.quotations}
      salespersons={data.salespersons}
      waitingEnquiries={waitingEnquiries}
      userRole={session?.role || 'USER'}
    />
  );
}

export default function MobileQuotationsPage() {
  return (
    <Suspense fallback={<MobileQuotationsLoadingSkeleton />}>
      <MobileQuotationsDataLoader />
    </Suspense>
  );
}
