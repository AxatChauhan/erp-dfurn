import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIstDayWindow } from '@/lib/dates';
import { normalizeIndianPhone } from '@/lib/lead-engine/enricher';
import { verifyTelephonyDeviceAuth } from '@/lib/telephony/webhook-security';

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s (Missed / Unanswered)';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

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

async function extractPayload(req: Request): Promise<Record<string, any>> {
  const url = new URL(req.url);
  const queryParams: Record<string, any> = {};
  url.searchParams.forEach((val, key) => {
    queryParams[key] = val;
  });

  let bodyData: Record<string, any> = {};
  const contentType = (req.headers.get('content-type') || '').toLowerCase();

  if (contentType.includes('application/json')) {
    bodyData = await req.json().catch(() => ({}));
  } else if (contentType.includes('form') || contentType.includes('urlencoded')) {
    const formData = await req.formData().catch(() => null);
    if (formData) {
      formData.forEach((val, key) => {
        bodyData[key] = val;
      });
    }
  } else {
    // Attempt json parse as fallback
    bodyData = await req.json().catch(() => ({}));
  }

  return { ...queryParams, ...bodyData };
}

async function processCallLog(payload: Record<string, any>) {
  // Support d'furn Android Field App and standard payload parameter formats
  const rawPhone = String(
    payload.phone ||
    payload.call_number ||
    payload.number ||
    payload.phoneNumber ||
    ''
  ).trim();

  const rawDuration = parseInt(
    String(payload.duration || payload.call_duration || payload.duration_seconds || '0'),
    10
  );

  const callType = String(payload.type || payload.call_type || payload.direction || 'Outgoing').trim();
  const repName = String(payload.repName || payload.agent || payload.salesperson || 'Android Sync Rep').trim();
  const sessionId = payload.sessionId || payload.session_id || null;
  const notes = payload.notes || payload.comment || null;
  const recordingUrl = String(payload.recording_url || payload.recordingUrl || payload.audio_url || payload.recording || '').trim() || null;
  const rawCallMadeAt = payload.callMadeAt || payload.call_made_at || payload.connectedAt || payload.callStartTime || payload.startTime || null;
  const rawCallEndedAt = payload.callEndedAt || payload.call_ended_at || payload.endedAt || payload.callEndTime || payload.endTime || null;

  if (!rawPhone && !sessionId) {
    return NextResponse.json(
      { error: 'Phone number (phone / call_number) or sessionId is required' },
      { status: 400 }
    );
  }

  const durationSeconds = isNaN(rawDuration) ? 0 : Math.max(0, rawDuration);
  const durationLabel = formatDuration(durationSeconds);
  const today = getIstDayWindow().isoDateIst;
  const phoneDigits = rawPhone.replace(/\D/g, '');
  const last10Digits = phoneDigits.slice(-10);

  // 1. Locate matching TelephonyCallSession
  let sessionRecord: any = null;

  if (sessionId) {
    sessionRecord = await prisma.telephonyCallSession.findUnique({
      where: { id: sessionId },
      include: { lead: true, enquiry: true },
    });
  }

  if (!sessionRecord && last10Digits) {
    // Find the most recent active/dispatched session matching this phone number
    sessionRecord = await prisma.telephonyCallSession.findFirst({
      where: {
        phoneNumber: { contains: last10Digits },
        status: { in: ['DISPATCHED', 'RINGING', 'CONNECTED'] },
      },
      orderBy: { createdAt: 'desc' },
      include: { lead: true, enquiry: true },
    });

    // Fallback: match any session in the last 2 hours for this number
    if (!sessionRecord) {
      sessionRecord = await prisma.telephonyCallSession.findFirst({
        where: {
          phoneNumber: { contains: last10Digits },
          createdAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) },
        },
        orderBy: { createdAt: 'desc' },
        include: { lead: true, enquiry: true },
      });
    }
  }

  // 2. Update the session if found
  if (sessionRecord) {
    const connectedDate = parseTimestamp(rawCallMadeAt);
    const endedDate = parseTimestamp(rawCallEndedAt) || new Date();

    const updatePayload: any = {
      status: 'ENDED',
      durationSeconds,
      durationFormatted: durationLabel,
      ...(connectedDate ? { connectedAt: connectedDate } : {}),
      endedAt: endedDate,
    };
    if (recordingUrl) {
      updatePayload.recordingUrl = recordingUrl;
    }

    sessionRecord = await (prisma.telephonyCallSession as any).update({
      where: { id: sessionRecord.id },
      data: updatePayload,
      include: { lead: true, enquiry: true },
    });
  }

  const matchInfo: {
    sessionId?: string;
    client?: { id: string; name: string };
    enquiry?: { id: string; enquiryNumber: string };
    lead?: { id: string; companyName: string; leadCode: string };
    logged: boolean;
  } = { logged: false };

  if (sessionRecord) {
    matchInfo.sessionId = sessionRecord.id;
  }

  // 3. Search or Update LeadEngineItem
  let targetLead = sessionRecord?.lead;
  if (!targetLead && last10Digits) {
    const { phone: normalizedPhone, whatsappPhone } = normalizeIndianPhone(rawPhone);
    targetLead = await prisma.leadEngineItem.findFirst({
      where: {
        OR: [
          ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
          ...(whatsappPhone ? [{ whatsappPhone }] : []),
          { phone: { contains: last10Digits } },
        ],
      },
    });
  }

  // If call originated directly from the Mobile APK without a desktop dispatch session,
  // auto-create a TelephonyCallSession so duration, timestamps, and recordings bind cleanly.
  if (!sessionRecord && (targetLead || last10Digits)) {
    const connectedDate = parseTimestamp(rawCallMadeAt);
    const endedDate = parseTimestamp(rawCallEndedAt) || new Date();
    const sessionCode = `DF-MOB-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    sessionRecord = await (prisma.telephonyCallSession as any).create({
      data: {
        sessionCode,
        leadId: targetLead?.id || null,
        enquiryId: targetLead?.convertedEnquiryId || null,
        companyName: targetLead?.companyName || rawPhone || 'Mobile Direct Call',
        contactPerson: targetLead?.contactPerson || null,
        phoneNumber: rawPhone || targetLead?.phone || last10Digits,
        phoneType: 'MOBILE',
        status: 'ENDED',
        dispatchedAt: connectedDate || endedDate,
        connectedAt: connectedDate || null,
        endedAt: endedDate,
        durationSeconds,
        durationFormatted: durationLabel,
        ...(recordingUrl ? { recordingUrl } : {}),
        quickNotes: notes || `Direct Mobile Call (${callType}) by ${repName}`,
      },
      include: { lead: true, enquiry: true },
    });
    matchInfo.sessionId = sessionRecord.id;
  }

  if (targetLead) {
    matchInfo.lead = {
      id: targetLead.id,
      companyName: targetLead.companyName,
      leadCode: targetLead.leadCode,
    };

    // Automatically transition NEW -> CONTACTED and stamp contactedAt
    const nowIso = new Date().toISOString();
    const rawIntel =
      targetLead.rawIntelligence && typeof targetLead.rawIntelligence === 'object'
        ? { ...(targetLead.rawIntelligence as Record<string, any>) }
        : {};
    const stageDates =
      rawIntel.leadStageDates && typeof rawIntel.leadStageDates === 'object'
        ? { ...(rawIntel.leadStageDates as Record<string, string>) }
        : {};
    if (!stageDates.contactedAt) stageDates.contactedAt = nowIso;

    const updateData: any = {
      rawIntelligence: { ...rawIntel, leadStageDates: stageDates },
    };
    if (targetLead.status === 'NEW') {
      updateData.status = 'CONTACTED';
    }
    const recTag = recordingUrl ? ` [Audio: ${recordingUrl}]` : '';
    updateData.enrichmentLog = `${targetLead.enrichmentLog || ''} · Call logged (${callType}, ${durationLabel})${recTag}`.trim();

    await prisma.leadEngineItem.update({
      where: { id: targetLead.id },
      data: updateData,
    });

    // If lead is linked to an enquiry, create communication log
    if (targetLead.convertedEnquiryId) {
      await prisma.communicationLog.create({
        data: {
          enquiryId: targetLead.convertedEnquiryId,
          stage: 'Enquiry',
          date: today,
          mode: 'Call',
          description: `${callType} call via Android Sync · Duration: ${durationLabel}${recTag}`,
          comment: notes,
          loggedByName: repName,
        },
      });
      await prisma.enquiry.update({
        where: { id: targetLead.convertedEnquiryId },
        data: { hasCommunication: true },
      });
      matchInfo.logged = true;
    }
  }

  // 4. If linked directly to an Enquiry from the session
  if (sessionRecord?.enquiryId && !matchInfo.logged) {
    const recTag = recordingUrl ? ` [Audio: ${recordingUrl}]` : '';
    await prisma.communicationLog.create({
      data: {
        enquiryId: sessionRecord.enquiryId,
        stage: 'Enquiry',
        date: today,
        mode: 'Call',
        description: `${callType} call via Android Sync · Duration: ${durationLabel}${recTag}`,
        comment: notes,
        loggedByName: repName,
      },
    });
    await prisma.enquiry.update({
      where: { id: sessionRecord.enquiryId },
      data: { hasCommunication: true },
    });
    matchInfo.logged = true;
  }

  return NextResponse.json({
    success: true,
    phone: rawPhone,
    duration: durationLabel,
    durationSeconds,
    type: callType,
    session: sessionRecord ? {
      id: sessionRecord.id,
      sessionCode: sessionRecord.sessionCode,
      status: sessionRecord.status,
      durationSeconds: sessionRecord.durationSeconds,
      durationFormatted: sessionRecord.durationFormatted,
      companyName: sessionRecord.companyName,
      contactPerson: sessionRecord.contactPerson,
    } : null,
    match: matchInfo,
    message: 'Call successfully logged and synced with ERP',
  });
}

// GET endpoint supports health checks AND URL query logging (?phone=...&duration=...)
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const hasPhone = url.searchParams.has('phone') || url.searchParams.has('call_number') || url.searchParams.has('number');
    const hasSession = url.searchParams.has('sessionId') || url.searchParams.has('session_id');

    if (hasPhone || hasSession) {
      const auth = await verifyTelephonyDeviceAuth(req);
      if (!auth) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const payload = await extractPayload(req);
      return await processCallLog(payload);
    }

    return NextResponse.json({
      status: 'ONLINE',
      service: "D'furn Telephony & Call-Log Listener",
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('Telephony call-log GET error:', err);
    return NextResponse.json({ error: err.message || 'Internal telephony server error' }, { status: 500 });
  }
}

// POST endpoint supports JSON, Form-data, and URL parameters
export async function POST(req: Request) {
  try {
    const auth = await verifyTelephonyDeviceAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const payload = await extractPayload(req);
    return await processCallLog(payload);
  } catch (err: any) {
    console.error('Telephony call-log POST error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal telephony server error' },
      { status: 500 }
    );
  }
}
