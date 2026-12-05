import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Lead ID is required' }, { status: 400 });
    }

    const lead = await prisma.leadEngineItem.findUnique({
      where: { id },
      include: {
        assignedTo: {
          select: { id: true, name: true, employeeCode: true, designation: true },
        },
        convertedEnquiry: {
          select: { id: true, enquiryNumber: true, stage: true },
        },
        siteVisits: {
          orderBy: { scheduledAt: 'desc' },
          include: {
            photos: {
              select: {
                id: true,
                url: true,
                category: true,
                caption: true,
                createdAt: true,
              },
            },
          },
        },
        callSessions: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            sessionCode: true,
            status: true,
            dispatchedAt: true,
            connectedAt: true,
            endedAt: true,
            durationSeconds: true,
            durationFormatted: true,
            recordingUrl: true,
            outcome: true,
            quickNotes: true,
            transcription: true, // Complete verbatim dialogue without truncation
            aiSummary: true,
            detectedOutcome: true,
            createdAt: true,
          },
        },
        attachments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            url: true,
            category: true,
            originalName: true,
            caption: true,
            createdAt: true,
          },
        },
        outreachLogs: {
          orderBy: { dispatchedAt: 'desc' },
          select: {
            id: true,
            channel: true,
            recipientPhone: true,
            messageContent: true,
            templateType: true,
            dispatchedAt: true,
            status: true,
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

    return NextResponse.json({
      success: true,
      lead,
    });
  } catch (err: any) {
    console.error('Telephony lead [id] GET error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
