import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import {
  toSecureMediaUrl,
  parseSecureMediaRef,
  createSignedStorageUrl,
} from '@/lib/telephony/supabase-storage';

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

    const signMedia = new URL(req.url).searchParams.get('signMedia') === '1';
    const resolveMobileUrl = async (raw: string | null | undefined): Promise<string | null> => {
      const proxy = toSecureMediaUrl(raw);
      if (!proxy) return null;
      if (!signMedia) return proxy;
      const ref = parseSecureMediaRef(proxy);
      if (!ref) return proxy;
      return (await createSignedStorageUrl(ref.bucket, ref.storagePath, 3600)) || proxy;
    };

    const [callSessions, attachments, siteVisits] = await Promise.all([
      Promise.all(
        (lead.callSessions || []).map(async (cs) => ({
          ...cs,
          recordingUrl: await resolveMobileUrl(cs.recordingUrl),
        }))
      ),
      Promise.all(
        (lead.attachments || []).map(async (att) => ({
          ...att,
          url: (await resolveMobileUrl(att.url)) || att.url,
        }))
      ),
      Promise.all(
        (lead.siteVisits || []).map(async (sv) => ({
          ...sv,
          photos: await Promise.all(
            (sv.photos || []).map(async (ph) => ({
              ...ph,
              url: (await resolveMobileUrl(ph.url)) || ph.url,
            }))
          ),
        }))
      ),
    ]);

    return NextResponse.json({
      success: true,
      lead: {
        ...lead,
        callSessions,
        attachments,
        siteVisits,
      },
    });
  } catch (err: any) {
    console.error('Telephony lead [id] GET error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
