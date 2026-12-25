import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { processCallAudioForDisposition } from '@/lib/telephony/ai-disposition';
import { uploadCallRecordingToSupabase, toSecureMediaUrl } from '@/lib/telephony/supabase-storage';
import { verifyTelephonyDeviceAuth } from '@/lib/telephony/webhook-security';
import crypto from 'crypto';

const MAX_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB audio limit
const ALLOWED_AUDIO_EXTENSIONS = ['m4a', 'mp3', 'wav', 'aac', 'amr', 'ogg', '3gp'];

function parseTimestamp(val: any): Date | undefined {
  if (!val) return undefined;
  if (typeof val === 'number') {
    return isNaN(val) ? undefined : new Date(val);
  }
  const str = String(val).trim();
  if (!str) return undefined;
  if (/^\d+$/.test(str)) {
    const num = Number(str);
    return isNaN(num) ? undefined : new Date(num);
  }
  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? undefined : parsed;
}

function extOf(filename: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(filename || '');
  return m ? m[1].toLowerCase() : '';
}

export async function GET(req: NextRequest) {
  const auth = await verifyTelephonyDeviceAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({
    status: 'ONLINE',
    service: "D'furn Telephony Recording Storage",
    supportedFormats: ALLOWED_AUDIO_EXTENSIONS,
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyTelephonyDeviceAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = new URL(req.url);
    const searchParams = url.searchParams;

    let buffer: Buffer | null = null;
    let fileName = searchParams.get('filename') || searchParams.get('name') || '';
    let rawPhone = searchParams.get('phone') || searchParams.get('number') || '';
    let sessionId = searchParams.get('sessionId') || searchParams.get('session_id') || '';
    let repName = searchParams.get('repName') || searchParams.get('agent') || 'Android Sync Rep';
    let rawDuration = searchParams.get('duration') || '0';
    let rawCallMadeAt = searchParams.get('callMadeAt') || searchParams.get('startTime') || '';
    let rawCallEndedAt = searchParams.get('callEndedAt') || searchParams.get('endTime') || '';
    let rawRecordingNotice = searchParams.get('recordingNoticeGiven') || '';

    const contentType = (req.headers.get('content-type') || '').toLowerCase();

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData().catch(() => null);
      if (formData) {
        const file = formData.get('file') as File | null;
        if (file) {
          fileName = file.name || fileName;
          const arrayBuffer = await file.arrayBuffer();
          buffer = Buffer.from(arrayBuffer);
        }
        rawPhone = String(formData.get('phone') || formData.get('number') || rawPhone);
        sessionId = String(formData.get('sessionId') || formData.get('session_id') || sessionId);
        repName = String(formData.get('repName') || formData.get('agent') || repName);
        rawDuration = String(formData.get('duration') || rawDuration);
        rawCallMadeAt = String(formData.get('callMadeAt') || formData.get('startTime') || rawCallMadeAt);
        rawCallEndedAt = String(formData.get('callEndedAt') || formData.get('endTime') || rawCallEndedAt);
        rawRecordingNotice = String(formData.get('recordingNoticeGiven') || rawRecordingNotice);
      }
    }

    if (!buffer || buffer.length === 0) {
      // Raw binary stream (from d'furn Android Field App "File" body)
      const arrayBuffer = await req.arrayBuffer().catch(() => null);
      if (arrayBuffer && arrayBuffer.byteLength > 0) {
        buffer = Buffer.from(arrayBuffer);
      }
    }

    if (!buffer || buffer.length === 0) {
      return NextResponse.json({ error: 'No audio data received' }, { status: 400 });
    }

    if (buffer.length > MAX_SIZE_BYTES) {
      return NextResponse.json({ error: 'Audio file exceeds 25 MB limit' }, { status: 400 });
    }

    // Default to .m4a if no extension detected
    if (!fileName) {
      const cleanDigits = rawPhone.replace(/\D/g, '') || String(Date.now());
      fileName = `call_${cleanDigits}.m4a`;
    }

    let ext = extOf(fileName);
    if (!ext || !ALLOWED_AUDIO_EXTENSIONS.includes(ext)) {
      ext = 'm4a';
      if (!fileName.endsWith('.m4a')) {
        fileName = `${fileName}.m4a`;
      }
    }

    const durationSeconds = parseInt(String(rawDuration || '0'), 10) || 0;
    const recordingNoticeGiven = ['true', '1', 'yes'].includes(rawRecordingNotice.trim().toLowerCase());

    // Upload directly to Supabase Storage (call-recordings bucket)
    const today = new Date().toISOString().split('T')[0];
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const safeBaseName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storedFileName = `${Date.now()}_${randomSuffix}_${safeBaseName}`;

    const supabaseUpload = await uploadCallRecordingToSupabase({
      buffer,
      fileName,
      todayDate: today,
    });

    if (!supabaseUpload.success || !supabaseUpload.publicUrl) {
      return NextResponse.json(
        { error: `Call recording upload failed: ${supabaseUpload.error || 'Storage unavailable'}` },
        { status: 503 }
      );
    }

    const publicUrl = supabaseUpload.publicUrl;

    const phoneDigits = rawPhone.replace(/\D/g, '');
    const last10Digits = phoneDigits.slice(-10);

    // Link with LeadEngineItem first so mobile-originated recordings also resolve the lead
    const matchedLead = last10Digits
      ? await prisma.leadEngineItem.findFirst({
          where: {
            OR: [
              { phone: { contains: last10Digits } },
              { whatsappPhone: { contains: last10Digits } },
            ],
          },
        })
      : null;

    // Link with TelephonyCallSession
    let sessionRecord: any = null;

    if (sessionId && !sessionId.startsWith('MOBILE-')) {
      sessionRecord = await (prisma.telephonyCallSession as any).findUnique({
        where: { id: sessionId },
      });
    }

    if (!sessionRecord && last10Digits) {
      sessionRecord = await (prisma.telephonyCallSession as any).findFirst({
        where: {
          phoneNumber: { contains: last10Digits },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    // If this call was dialed directly from the Mobile APK (no desktop dispatch row yet),
    // auto-create the TelephonyCallSession so recording + Gemini verbatim transcript always persist.
    if (!sessionRecord) {
      const connectedDate = parseTimestamp(rawCallMadeAt);
      const endedDate = parseTimestamp(rawCallEndedAt) || new Date();
      const sessionCode = `DF-MOB-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

      sessionRecord = await (prisma.telephonyCallSession as any).create({
        data: {
          sessionCode,
          leadId: matchedLead?.id || null,
          enquiryId: matchedLead?.convertedEnquiryId || null,
          companyName: matchedLead?.companyName || rawPhone || 'Mobile Direct Call',
          contactPerson: matchedLead?.contactPerson || null,
          phoneNumber: rawPhone || matchedLead?.phone || last10Digits || 'UNKNOWN',
          phoneType: 'MOBILE',
          status: 'ENDED',
          dispatchedAt: connectedDate || endedDate,
          connectedAt: connectedDate || null,
          endedAt: endedDate,
          durationSeconds,
          recordingDuration: durationSeconds || null,
          durationFormatted: durationSeconds > 0 ? `${durationSeconds}s` : 'Recorded',
          recordingUrl: publicUrl,
          recordingNoticeGiven,
          quickNotes: `Mobile Call Recording uploaded by ${repName}`,
        },
      });
    }

    let aiDispositionResult: any = null;

    if (sessionRecord) {
      const connectedDate = parseTimestamp(rawCallMadeAt);
      const endedDate = parseTimestamp(rawCallEndedAt);

      const updateData: any = {
        recordingUrl: publicUrl,
        ...(recordingNoticeGiven ? { recordingNoticeGiven: true } : {}),
        ...(matchedLead && !sessionRecord.leadId ? { leadId: matchedLead.id } : {}),
        ...(durationSeconds > 0 ? { durationSeconds, recordingDuration: durationSeconds, durationFormatted: `${durationSeconds}s` } : {}),
        ...(connectedDate ? { connectedAt: connectedDate } : {}),
        ...(endedDate ? { endedAt: endedDate } : {}),
      };

      await (prisma.telephonyCallSession as any).update({
        where: { id: sessionRecord.id },
        data: updateData,
      });

      // Run AI Audio Transcription & Auto-Disposition
      try {
        aiDispositionResult = await processCallAudioForDisposition({
          sessionId: sessionRecord.id,
          audioBuffer: buffer,
          mimeType: ext === 'mp3' ? 'audio/mp3' : ext === 'wav' ? 'audio/wav' : 'audio/m4a',
          durationSeconds: durationSeconds || sessionRecord.durationSeconds || 0,
          companyName: sessionRecord.companyName,
          contactPerson: sessionRecord.contactPerson || undefined,
        });
      } catch (aiErr) {
        console.warn('AI call disposition error during recording upload:', aiErr);
      }
    }

    // Link with LeadEngineItem if available
    if (matchedLead) {
      await prisma.leadEngineItem.update({
        where: { id: matchedLead.id },
        data: {
          status: matchedLead.status === 'NEW' ? 'CONTACTED' : matchedLead.status,
          enrichmentLog: `${matchedLead.enrichmentLog || ''} · Call recording stored: [Audio](${publicUrl})`.trim(),
        },
      });

      if (matchedLead.convertedEnquiryId) {
        await prisma.communicationLog.create({
          data: {
            enquiryId: matchedLead.convertedEnquiryId,
            stage: 'Enquiry',
            date: today,
            mode: 'Call',
            description: `Call recording uploaded · ${fileName}`,
            comment: `Recording file: ${publicUrl}`,
            loggedByName: repName,
          },
        });
      }
    }

    const proxyMediaUrl = toSecureMediaUrl(publicUrl) || publicUrl;

    return NextResponse.json({
      success: true,
      recordingUrl: proxyMediaUrl,
      fileName: storedFileName,
      sizeBytes: buffer.length,
      sessionId: sessionRecord ? sessionRecord.id : null,
      aiDisposition: aiDispositionResult,
      session: sessionRecord
        ? {
            id: sessionRecord.id,
            sessionCode: sessionRecord.sessionCode,
            durationSeconds: durationSeconds || sessionRecord.durationSeconds || 0,
            durationFormatted:
              durationSeconds > 0
                ? `${durationSeconds}s`
                : sessionRecord.durationFormatted || 'Recorded',
            recordingUrl: proxyMediaUrl,
            transcription: aiDispositionResult?.transcription ?? sessionRecord.transcription ?? null,
            aiSummary: aiDispositionResult?.aiSummary ?? sessionRecord.aiSummary ?? null,
            detectedOutcome:
              aiDispositionResult?.detectedOutcome ?? sessionRecord.detectedOutcome ?? null,
            createdAt: sessionRecord.createdAt?.toISOString?.() || new Date().toISOString(),
          }
        : null,
      message: 'Call recording successfully uploaded and linked',
    });
  } catch (error: any) {
    console.error('Call recording upload error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process call recording' },
      { status: 500 }
    );
  }
}
