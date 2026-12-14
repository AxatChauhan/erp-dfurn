import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { verifyTelephonyDeviceAuth } from '@/lib/telephony/webhook-security';
import {
  ALLOWED_MEDIA_BUCKETS,
  createSignedStorageUrl,
  parseSecureMediaRef,
} from '@/lib/telephony/supabase-storage';

export async function GET(req: NextRequest) {
  try {
    const session = await getAuthenticatedSession(req);
    const deviceAuth = session ? null : await verifyTelephonyDeviceAuth(req);
    if (!session && !deviceAuth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(req.url);
    const bucket = (url.searchParams.get('bucket') || '').trim();
    const rawPath = (url.searchParams.get('path') || '').trim();

    if (!ALLOWED_MEDIA_BUCKETS.has(bucket) || !rawPath) {
      return NextResponse.json({ error: 'Invalid media bucket or path' }, { status: 400 });
    }

    const ref = parseSecureMediaRef(`/api/telephony/media?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(rawPath)}`);
    if (!ref) {
      return NextResponse.json({ error: 'Invalid media reference' }, { status: 400 });
    }

    // Scope SALES / USER sessions to media linked to their assigned leads or enquiries
    if (session && (session.role === 'SALES' || session.role === 'USER')) {
      const empId = session.employeeId || '__none__';
      const userId = session.userId || '__none__';
      const [callMatch, photoMatch, enquiryMatch] = await Promise.all([
        prisma.telephonyCallSession.findFirst({
          where: {
            recordingUrl: { contains: ref.storagePath },
            OR: [
              { repId: empId },
              { userId },
              { lead: { is: { assignedToId: empId } } },
              { enquiry: { is: { salespersonId: empId } } },
            ],
          },
          select: { id: true },
        }),
        prisma.leadAttachment.findFirst({
          where: {
            url: { contains: ref.storagePath },
            lead: { is: { assignedToId: empId } },
          },
          select: { id: true },
        }),
        prisma.enquiryFile.findFirst({
          where: {
            url: { contains: ref.storagePath },
            enquiry: { is: { salespersonId: empId } },
          },
          select: { id: true },
        }),
      ]);

      if (!callMatch && !photoMatch && !enquiryMatch) {
        return NextResponse.json({ error: 'Forbidden: Media access denied' }, { status: 403 });
      }
    }

    const signedUrl = await createSignedStorageUrl(ref.bucket, ref.storagePath, 3600);
    if (!signedUrl) {
      return NextResponse.json({ error: 'Media object unavailable or storage signing failed' }, { status: 404 });
    }

    if (url.searchParams.get('format') === 'json') {
      return NextResponse.json(
        { success: true, signedUrl },
        { headers: { 'Cache-Control': 'private, max-age=240' } }
      );
    }

    const res = NextResponse.redirect(signedUrl, 302);
    res.headers.set('Cache-Control', 'private, max-age=240');
    return res;
  } catch (err: any) {
    console.error('Telephony media proxy error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to serve media' }, { status: 500 });
  }
}
