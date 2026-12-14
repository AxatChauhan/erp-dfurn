import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { hashPhoneForSuppression } from '@/lib/lead-engine/compliance';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = new URL(req.url);
    const rawPhone = url.searchParams.get('phone') || url.searchParams.get('number') || '';
    const cleanDigits = rawPhone.replace(/\D/g, '').slice(-10);

    if (!cleanDigits || cleanDigits.length < 8) {
      return NextResponse.json({ found: false, error: 'Valid phone number required' }, { status: 400 });
    }

    // 0. Check DNC suppression table first
    const phoneHash = hashPhoneForSuppression(rawPhone);
    const suppressed = phoneHash
      ? await prisma.dncSuppression.findUnique({
          where: { phoneHash },
          select: { id: true, reason: true },
        })
      : null;

    // 1. Check LeadEngineItem first (Prospects)
    const lead = await prisma.leadEngineItem.findFirst({
      where: {
        phone: { contains: cleanDigits },
      },
      select: {
        id: true,
        companyName: true,
        category: true,
        contactPerson: true,
        leadTier: true,
        doNotCall: true,
        rawIntelligence: true,
      },
    });

    if (lead) {
      let businessTitle = lead.category || 'Commercial Enterprise';
      if (lead.rawIntelligence && typeof lead.rawIntelligence === 'object') {
        const intel = lead.rawIntelligence as Record<string, any>;
        if (intel.archetype) businessTitle = String(intel.archetype);
        else if (intel.primaryDomain) businessTitle = String(intel.primaryDomain);
      }

      return NextResponse.json({
        found: true,
        leadId: lead.id,
        type: 'LEAD',
        companyName: lead.companyName,
        businessTitle,
        contactPerson: lead.contactPerson || null,
        tier: lead.leadTier,
        doNotCall: Boolean(lead.doNotCall || suppressed),
      });
    }

    if (suppressed) {
      return NextResponse.json({
        found: false,
        doNotCall: true,
        reason: suppressed.reason,
      });
    }

    // 2. Check TelephonyCallSession
    const sessionMatch = await prisma.telephonyCallSession.findFirst({
      where: {
        phoneNumber: { contains: cleanDigits },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        companyName: true,
        contactPerson: true,
        leadId: true,
        enquiryId: true,
        clientId: true,
      },
    });

    if (sessionMatch) {
      return NextResponse.json({
        found: true,
        type: 'CALL_SESSION',
        companyName: sessionMatch.companyName,
        businessTitle: 'Commercial Prospect (Logged Call)',
        contactPerson: sessionMatch.contactPerson || null,
        leadId: sessionMatch.leadId || null,
      });
    }

    // 3. Check Client
    const client = await prisma.client.findFirst({
      where: {
        OR: [
          { companyName: { contains: cleanDigits } },
          { name: { contains: cleanDigits } },
        ],
      },
      select: {
        id: true,
        name: true,
        companyName: true,
        contactPerson: true,
        businessMode: true,
      },
    });

    if (client) {
      return NextResponse.json({
        found: true,
        clientId: client.id,
        type: 'CLIENT',
        companyName: client.companyName || client.name,
        businessTitle: `Existing Client - ${client.businessMode || 'B2B'}`,
        contactPerson: client.contactPerson || null,
      });
    }

    return NextResponse.json({
      found: false,
      message: 'Number not recognized in ERP database',
    });
  } catch (err: any) {
    console.error('Lead lookup error:', err);
    return NextResponse.json({ found: false, error: err.message }, { status: 500 });
  }
}
