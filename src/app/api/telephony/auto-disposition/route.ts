import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { processCallAudioForDisposition } from '@/lib/telephony/ai-disposition';
import { getAuthenticatedSession } from '@/lib/auth';
import fs from 'fs';
import path from 'path';

export async function POST(req: NextRequest) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { sessionId, leadId, durationSeconds } = body;

    let targetSessionId = sessionId;

    if (!targetSessionId && leadId) {
      const recentSession = await prisma.telephonyCallSession.findFirst({
        where: { leadId },
        orderBy: { createdAt: 'desc' },
      });
      if (recentSession) {
        targetSessionId = recentSession.id;
      }
    }

    if (!targetSessionId) {
      // Find the most recent active or ended call session for this user
      const recent = await prisma.telephonyCallSession.findFirst({
        where: {
          OR: [
            ...(session.employeeId ? [{ repId: session.employeeId }] : []),
            { userId: session.userId },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });
      if (recent) {
        targetSessionId = recent.id;
      }
    }

    if (!targetSessionId) {
      return NextResponse.json({ error: 'No call session found to auto-dispose' }, { status: 404 });
    }

    const callSession = await prisma.telephonyCallSession.findUnique({
      where: { id: targetSessionId },
      include: { lead: true },
    });

    if (!callSession) {
      return NextResponse.json({ error: 'Call session not found' }, { status: 404 });
    }

    // Attempt to load recording audio buffer if recording exists
    let audioBuffer: Buffer | null = null;
    let mimeType = 'audio/m4a';

    if (callSession.recordingUrl) {
      if (callSession.recordingUrl.startsWith('/uploads/')) {
        const localPath = path.join(process.cwd(), 'public', callSession.recordingUrl);
        if (fs.existsSync(localPath)) {
          audioBuffer = fs.readFileSync(localPath);
          const ext = path.extname(localPath).toLowerCase().replace('.', '');
          mimeType = ext === 'wav' ? 'audio/wav' : ext === 'mp3' ? 'audio/mpeg' : 'audio/m4a';
        }
      } else if (callSession.recordingUrl.startsWith('http')) {
        try {
          const audioRes = await fetch(callSession.recordingUrl, { signal: AbortSignal.timeout(8000) });
          if (audioRes.ok) {
            const arr = await audioRes.arrayBuffer();
            audioBuffer = Buffer.from(arr);
            mimeType = audioRes.headers.get('content-type') || 'audio/wav';
          }
        } catch (fetchErr) {
          console.warn('Could not fetch cloud recording for transcription:', fetchErr);
        }
      }
    }

    const effectiveDuration = callSession.durationSeconds || durationSeconds || 0;

    const aiResult = await processCallAudioForDisposition({
      sessionId: callSession.id,
      audioBuffer,
      mimeType,
      durationSeconds: effectiveDuration,
      companyName: callSession.companyName,
      contactPerson: callSession.contactPerson || undefined,
    });

    return NextResponse.json({
      success: true,
      message: 'AI Auto-Disposition generated successfully',
      sessionId: callSession.id,
      aiDisposition: aiResult,
    });
  } catch (err: any) {
    console.error('Telephony auto-disposition POST error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(req.url);
    const sessionId = url.searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    const callSession = await prisma.telephonyCallSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        sessionCode: true,
        companyName: true,
        contactPerson: true,
        phoneNumber: true,
        durationSeconds: true,
        transcription: true,
        aiSummary: true,
        detectedOutcome: true,
        suggestedFollowUp: true,
        aiDispositionReady: true,
        recordingUrl: true,
      },
    });

    if (!callSession) {
      return NextResponse.json({ error: 'Call session not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      session: callSession,
    });
  } catch (err: any) {
    console.error('Telephony auto-disposition GET error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
