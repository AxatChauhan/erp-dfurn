import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { invalidateLeadKpiCache, isManagerOrAdminRole } from '@/lib/lead-engine/lead-service';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const lead = await prisma.leadEngineItem.findUnique({
    where: { id },
    include: {
      assignedTo: {
        select: { id: true, name: true, employeeCode: true, designation: true },
      },
      convertedEnquiry: {
        select: { id: true, enquiryNumber: true, stage: true },
      },
      callSessions: {
        orderBy: { createdAt: 'desc' },
        take: 15,
        select: {
          id: true,
          sessionCode: true,
          phoneNumber: true,
          status: true,
          dispatchedAt: true,
          connectedAt: true,
          endedAt: true,
          durationSeconds: true,
          durationFormatted: true,
          outcome: true,
          quickNotes: true,
          recordingUrl: true,
          recordingDuration: true,
          transcription: true,
          aiSummary: true,
          detectedOutcome: true,
          aiDispositionReady: true,
          createdAt: true,
          rep: {
            select: { id: true, name: true, employeeCode: true },
          },
        },
      },
      siteVisits: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          visitCode: true,
          status: true,
          scheduledAt: true,
          checkedInAt: true,
          checkedOutAt: true,
          checkInAddress: true,
          isGeofenceVerified: true,
          propertyType: true,
          siteReadiness: true,
          metContactName: true,
          metContactRole: true,
          metContactPhone: true,
          visitNotes: true,
          nextAction: true,
          rep: {
            select: { id: true, name: true, employeeCode: true },
          },
          photos: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              url: true,
              category: true,
              originalName: true,
              caption: true,
              uploadedByName: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  if ((session.role === 'SALES' || session.role === 'USER') && lead.assignedToId !== session.employeeId) {
    return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
  }

  return NextResponse.json({ lead });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isManagerOrAdminRole(session.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Super Admin or Manager access required to delete leads.' },
      { status: 403 }
    );
  }

  const { id } = await params;
  const lead = await prisma.leadEngineItem.findUnique({
    where: { id },
    select: {
      id: true,
      leadCode: true,
      convertedEnquiryId: true,
      convertedEnquiry: { select: { enquiryNumber: true } },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  if (lead.convertedEnquiryId) {
    return NextResponse.json(
      {
        error: `Cannot delete lead ${lead.leadCode} because it is converted to Enquiry #${lead.convertedEnquiry?.enquiryNumber || lead.convertedEnquiryId}.`,
      },
      { status: 409 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.leadEngineItem.delete({ where: { id } });
  });

  invalidateLeadKpiCache();
  return NextResponse.json({ success: true, deletedId: id });
}
