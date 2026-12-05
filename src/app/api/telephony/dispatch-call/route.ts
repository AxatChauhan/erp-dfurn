import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { assertSafeWebhookUrl } from '@/lib/telephony/webhook-security';

function cleanDialingNumber(raw: string): { cleanNumber: string; phoneType: string } {
  const digits = raw.replace(/\D/g, '');
  
  // Landline check (Ahmedabad 079, Surat 0261, Vadodara 0265, Rajkot 0281, Mumbai 022, Delhi 011, etc.)
  const isLandline = (
    raw.startsWith('0') ||
    digits.startsWith('079') ||
    digits.startsWith('79') ||
    digits.startsWith('0261') ||
    digits.startsWith('0265') ||
    digits.startsWith('0281') ||
    digits.startsWith('022') ||
    digits.startsWith('011') ||
    digits.startsWith('080')
  ) && !raw.startsWith('+91');

  if (isLandline) {
    let clean = digits;
    if (!clean.startsWith('0')) {
      clean = '0' + clean;
    }
    return { cleanNumber: clean, phoneType: 'LANDLINE' };
  }

  // Mobile check: Return standard 10-digit Indian mobile format (no plus or 91 to prevent URL encoding loss)
  if (digits.length === 10) {
    return { cleanNumber: digits, phoneType: 'MOBILE' };
  } else if (digits.length === 12 && digits.startsWith('91')) {
    return { cleanNumber: digits.slice(2), phoneType: 'MOBILE' };
  }

  return { cleanNumber: raw.trim(), phoneType: 'UNKNOWN' };
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { leadId, phoneNumber, contactPerson, companyName, enquiryId, clientId } = body;

    if (!phoneNumber) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    // 1. Fetch Rep Telephony Handset Configuration
    let webhookUrl: string | null = null;
    let deviceName: string = 'Company Mobile';

    if (session.employeeId) {
      const emp = await prisma.employee.findUnique({
        where: { id: session.employeeId },
        select: {
          telephonyEnabled: true,
          telephonyWebhookUrl: true,
          telephonyDeviceName: true,
        },
      });
      if (emp && emp.telephonyWebhookUrl) {
        webhookUrl = emp.telephonyWebhookUrl;
        deviceName = emp.telephonyDeviceName || deviceName;
      }
    }

    if (!webhookUrl) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: {
          telephonyEnabled: true,
          telephonyWebhookUrl: true,
          telephonyDeviceName: true,
        },
      });
      if (user && user.telephonyWebhookUrl) {
        webhookUrl = user.telephonyWebhookUrl;
        deviceName = user.telephonyDeviceName || deviceName;
      }
    }

    if (!webhookUrl) {
      return NextResponse.json(
        {
          error: "No company mobile handset configured for your account. Please set up your D'furn Dialer & Sync app in Telephony Settings.",
          requiresHandsetSetup: true,
        },
        { status: 400 }
      );
    }

    let safeWebhookUrl: string;
    try {
      safeWebhookUrl = assertSafeWebhookUrl(webhookUrl).toString();
    } catch (err: any) {
      return NextResponse.json({ error: err.message || 'Invalid handset webhook URL' }, { status: 400 });
    }

    // 2. Strict Do-Not-Call (DNC) check for Leads
    let leadRecord: any = null;
    if (leadId) {
      leadRecord = await prisma.leadEngineItem.findUnique({
        where: { id: leadId },
      });

      if (!leadRecord) {
        return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
      }

      if (leadRecord.doNotCall) {
        return NextResponse.json(
          { error: 'Strict DNC Protection: This lead is marked Do Not Call. Push-to-dial is disabled.' },
          { status: 403 }
        );
      }
    }

    // 3. Format and clean number for native Android SIM dialing
    const { cleanNumber, phoneType } = cleanDialingNumber(phoneNumber);
    const targetCompany = companyName || leadRecord?.companyName || 'Commercial Prospect';
    const targetContact = contactPerson || leadRecord?.contactPerson || null;

    // 4. Generate unique Call Session code
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randSuffix = Math.floor(1000 + Math.random() * 9000);
    const sessionCode = `DF-CALL-${dateStr}-${randSuffix}`;

    // 5. Create TelephonyCallSession
    const callSession = await prisma.telephonyCallSession.create({
      data: {
        sessionCode,
        repId: session.employeeId || null,
        userId: session.userId,
        leadId: leadId || null,
        enquiryId: enquiryId || null,
        clientId: clientId || null,
        companyName: targetCompany,
        contactPerson: targetContact,
        phoneNumber: cleanNumber,
        phoneType,
        status: 'DISPATCHED',
        dispatchedAt: new Date(),
      },
    });

    // Update lastCallDispatchedAt if Employee linked
    if (session.employeeId) {
      await prisma.employee.update({
        where: { id: session.employeeId },
        data: { lastCallDispatchedAt: new Date() },
      }).catch(() => {});
    }

    // 6. Trigger Handset via D'furn Dialer & Sync Webhook
    let webhookDelivered = false;
    let webhookErrorMessage: string | null = null;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const separator = safeWebhookUrl.includes('?') ? '&' : '?';
      const plain10 = cleanNumber.replace(/\D/g, '').slice(-10);
      const dispatchUrl = `${safeWebhookUrl}${separator}action=DIAL&number=${encodeURIComponent(cleanNumber)}&phone=${plain10}&clean_number=${plain10}&company=${encodeURIComponent(targetCompany)}&contact=${encodeURIComponent(targetContact || '')}&sessionId=${callSession.id}`;

      // Dispatch via GET first (Handset relay format)
      let webhookResponse = await fetch(dispatchUrl, {
        method: 'GET',
        signal: controller.signal,
      }).catch(() => null);

      // Fallback to POST with JSON body if GET fails
      if (!webhookResponse || !webhookResponse.ok) {
        webhookResponse = await fetch(dispatchUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'DIAL',
            number: cleanNumber,
            phone: plain10,
            clean_number: plain10,
            company: targetCompany,
            contact: targetContact,
            sessionId: callSession.id,
            sessionCode: callSession.sessionCode,
            dispatchedAt: new Date().toISOString(),
          }),
          signal: controller.signal,
        }).catch(() => null);
      }

      clearTimeout(timeoutId);

      if (webhookResponse && webhookResponse.ok) {
        webhookDelivered = true;
      } else {
        const errText = await webhookResponse?.text().catch(() => '');
        webhookDelivered = false;
        webhookErrorMessage = `Handset returned ${webhookResponse?.status || 'Error'}: ${errText || 'Not Found'}`;
      }
    } catch (whErr: any) {
      webhookErrorMessage = whErr.message || 'Timed out waiting for handset acknowledgement';
      console.warn('Telephony handset webhook warning:', webhookErrorMessage);
    }

    if (!webhookDelivered) {
      await prisma.telephonyCallSession.update({
        where: { id: callSession.id },
        data: { status: 'FAILED', endedAt: new Date() },
      }).catch(() => {});

      return NextResponse.json(
        {
          error: `Could not reach your phone: ${webhookErrorMessage}. Please ensure D'furn Dialer & Sync bridge is active on your device.`,
          webhookWarning: webhookErrorMessage,
        },
        { status: 400 }
      );
    }

    if (leadRecord) {
      const nowIso = new Date().toISOString();
      const rawIntel =
        leadRecord.rawIntelligence && typeof leadRecord.rawIntelligence === 'object'
          ? { ...(leadRecord.rawIntelligence as Record<string, any>) }
          : {};
      const stageDates =
        rawIntel.leadStageDates && typeof rawIntel.leadStageDates === 'object'
          ? { ...(rawIntel.leadStageDates as Record<string, string>) }
          : {};
      if (!stageDates.contactedAt) stageDates.contactedAt = nowIso;

      await prisma.leadEngineItem.update({
        where: { id: leadRecord.id },
        data: {
          ...(leadRecord.status === 'NEW' ? { status: 'CONTACTED' } : {}),
          rawIntelligence: { ...rawIntel, leadStageDates: stageDates },
        },
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      message: `Call dispatched to ${deviceName}`,
      session: {
        id: callSession.id,
        sessionCode: callSession.sessionCode,
        companyName: callSession.companyName,
        contactPerson: callSession.contactPerson,
        phoneNumber: callSession.phoneNumber,
        phoneType: callSession.phoneType,
        status: callSession.status,
        dispatchedAt: callSession.dispatchedAt,
      },
      device: deviceName,
      webhookDelivered,
      webhookWarning: webhookErrorMessage,
    });
  } catch (err: any) {
    console.error('Telephony dispatch-call error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
