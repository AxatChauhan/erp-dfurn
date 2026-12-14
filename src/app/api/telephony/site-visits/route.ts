import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { getIstDayWindow } from '@/lib/dates';
import { normalizeSiteChecklistInput } from '@/lib/telephony/mobile-helpers';
import { sendPushToAdmins } from '@/lib/telephony/admin-notifications';

/**
 * Calculates great-circle distance in meters between two GPS coordinates using Haversine formula
 */
function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Extracts latitude and longitude from Google Maps URL if present
 * e.g. https://www.google.com/maps/place/.../@23.0338,72.5074,17z...
 */
function extractCoordinatesFromMapsUrl(url: string | null): { lat: number; lng: number } | null {
  if (!url) return null;
  const match = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (match) {
    return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
  }
  const qMatch = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) {
    return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
  }
  return null;
}

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = new URL(req.url);
    const leadId = url.searchParams.get('leadId');
    const todayOnly = url.searchParams.get('todayOnly') === 'true';
    const repId = url.searchParams.get('repId') || (session?.role === 'SALES' ? session?.employeeId : null);

    const where: any = {};
    if (leadId) where.leadId = leadId;
    if (repId) where.repId = repId;

    if (todayOnly) {
      const { startUtc, endUtc } = getIstDayWindow();

      where.scheduledAt = {
        gte: startUtc,
        lt: endUtc,
      };
    }

    const visits = await prisma.leadSiteVisit.findMany({
      where,
      orderBy: { scheduledAt: 'desc' },
      include: {
        lead: {
          select: {
            id: true,
            leadCode: true,
            companyName: true,
            contactPerson: true,
            phone: true,
            address: true,
            city: true,
            mapsUrl: true,
            bossPriority: true,
          },
        },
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
      take: 50,
    });

    return NextResponse.json({
      success: true,
      count: visits.length,
      visits,
    });
  } catch (err: any) {
    console.error('Telephony site-visits GET error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch site visits' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
    if (errorResponse) return errorResponse;
    const session = ctx.session;
    const body = await req.json().catch(() => ({}));
    const { action = 'SCHEDULE' } = body;
    const isSalesRestricted = session.role === 'SALES' || session.role === 'USER';

    // ==========================================
    // ACTION 1: SCHEDULE A SITE VISIT
    // ==========================================
    if (action === 'SCHEDULE') {
      const { leadId, scheduledAt, repId, propertyType, visitNotes } = body;

      if (!leadId || !scheduledAt) {
        return NextResponse.json({ error: 'leadId and scheduledAt are required' }, { status: 400 });
      }

      const lead = await prisma.leadEngineItem.findUnique({ where: { id: leadId } });
      if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
      if (isSalesRestricted && lead.assignedToId !== session.employeeId) {
        return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
      }

      const dateStr = getIstDayWindow().isoDateIst.replace(/-/g, '');
      const randSuffix = Math.floor(1000 + Math.random() * 9000);
      const visitCode = `DF-VST-${dateStr}-${randSuffix}`;

      const scheduledDate = new Date(scheduledAt);
      const assignedRepId = repId || session?.employeeId || lead.assignedToId || null;

      const visit = await prisma.leadSiteVisit.create({
        data: {
          visitCode,
          leadId,
          repId: assignedRepId,
          scheduledAt: scheduledDate,
          status: 'SCHEDULED',
          propertyType: propertyType || 'Commercial Office',
          visitNotes: visitNotes || null,
        },
      });

      // Update lead's nextFollowUpAt & audit log
      const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
      await prisma.leadEngineItem.update({
        where: { id: leadId },
        data: {
          nextFollowUpAt: scheduledDate,
          auditLog: [
            {
              timestamp: new Date().toISOString(),
              action: 'SITE_VISIT_SCHEDULED',
              visitCode,
              scheduledAt: scheduledDate.toISOString(),
              changedBy: session?.name || 'Field Agent',
            },
            ...existingAudit,
          ].slice(0, 50),
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Site visit scheduled successfully',
        visit,
      });
    }

    // ==========================================
    // ACTION 2: CHECK IN WITH GPS GEOFENCING
    // ==========================================
    if (action === 'CHECK_IN') {
      const { visitId, leadId, lat, lng, address } = body;
      const targetVisitId = visitId;

      if (!targetVisitId && !leadId) {
        return NextResponse.json({ error: 'visitId or leadId is required' }, { status: 400 });
      }

      let visit = targetVisitId
        ? await prisma.leadSiteVisit.findUnique({ where: { id: targetVisitId }, include: { lead: true } })
        : await prisma.leadSiteVisit.findFirst({
            where: { leadId, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
            orderBy: { scheduledAt: 'desc' },
            include: { lead: true },
          });

      if (!visit && leadId) {
        const lead = await prisma.leadEngineItem.findUnique({ where: { id: leadId } });
        if (!lead) {
          return NextResponse.json({ error: 'Lead not found for site check-in' }, { status: 404 });
        }
        if (isSalesRestricted && lead.assignedToId !== session.employeeId) {
          return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
        }

        const dateStr = getIstDayWindow().isoDateIst.replace(/-/g, '');
        const randSuffix = Math.floor(1000 + Math.random() * 9000);
        const visitCode = `DF-VST-${dateStr}-${randSuffix}`;

        visit = await prisma.leadSiteVisit.create({
          data: {
            visitCode,
            leadId: lead.id,
            repId: session?.employeeId || lead.assignedToId || null,
            scheduledAt: new Date(),
            status: 'IN_PROGRESS',
            propertyType: 'Commercial Office',
          },
          include: { lead: true },
        });
      }

      if (!visit) {
        return NextResponse.json({ error: 'Matching site visit record not found' }, { status: 404 });
      }
      if (isSalesRestricted && visit.lead.assignedToId !== session.employeeId) {
        return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
      }

      const agentLat = parseFloat(lat);
      const agentLng = parseFloat(lng);
      let distanceMeters: number | null = null;
      let isVerified = false;

      // Extract target coordinates from lead's Google Maps URL if available
      const targetCoords = extractCoordinatesFromMapsUrl(visit.lead.mapsUrl);
      if (targetCoords && !isNaN(agentLat) && !isNaN(agentLng)) {
        distanceMeters = calculateHaversineDistanceMeters(
          agentLat,
          agentLng,
          targetCoords.lat,
          targetCoords.lng
        );
        // Geofence radius tolerance: 200m accounts for multi-story buildings and GPS drift
        isVerified = distanceMeters <= 200;
      } else if (!isNaN(agentLat) && !isNaN(agentLng)) {
        // Fallback: If no target coordinates known, stamp current GPS as proof of location
        isVerified = true;
        distanceMeters = 0;
      }

      const updatedVisit = await prisma.leadSiteVisit.update({
        where: { id: visit.id },
        data: {
          status: isVerified ? 'IN_PROGRESS' : visit.status,
          ...(isVerified ? { checkedInAt: new Date() } : {}),
          checkInLat: !isNaN(agentLat) ? agentLat : null,
          checkInLng: !isNaN(agentLng) ? agentLng : null,
          checkInAddress: address || null,
          distanceToSiteMeters: distanceMeters,
          isGeofenceVerified: isVerified,
        },
      });

      return NextResponse.json({
        success: true,
        blocked: !isVerified,
        message: isVerified
          ? `Check-in verified on site (${distanceMeters}m from location)`
          : `Checked in remotely (${distanceMeters}m away - blocked outside 200m)`,
        visit: updatedVisit,
        siteVisit: updatedVisit,
        isGeofenceVerified: isVerified,
        distanceMeters,
      });
    }

    // ==========================================
    // ACTION 3: COMPLETE SITE SURVEY & REPORT
    // ==========================================
    if (action === 'COMPLETE') {
      const {
        visitId,
        siteReadiness = 'Bare Shell',
        productRequirements = [],
        measurements = [],
        metContactName,
        metContactRole,
        metContactPhone,
        visitNotes,
        nextAction = 'SEND_CATALOG',
        nextFollowUpAt,
      } = body;
      const normalizedChecklist = normalizeSiteChecklistInput(body);

      if (!visitId) {
        return NextResponse.json({ error: 'visitId is required to complete inspection' }, { status: 400 });
      }

      const existingVisit = await prisma.leadSiteVisit.findUnique({
        where: { id: visitId },
        include: { lead: true },
      });

      if (!existingVisit) {
        return NextResponse.json({ error: 'Site visit record not found' }, { status: 404 });
      }
      if (isSalesRestricted && existingVisit.lead.assignedToId !== session.employeeId) {
        return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
      }

      const parsedFollowUp = nextFollowUpAt ? new Date(nextFollowUpAt) : null;

      const completedVisit = await prisma.leadSiteVisit.update({
        where: { id: visitId },
        data: {
          status: 'COMPLETED',
          checkedOutAt: new Date(),
          siteReadiness,
          productRequirements,
          measurements,
          liftAvailable: normalizedChecklist.liftAvailable,
          loadingBayAccess: normalizedChecklist.loadingBayAccess,
          powerReady: normalizedChecklist.powerReady,
          floorPlanAvailable: normalizedChecklist.floorPlanAvailable,
          metContactName: metContactName || null,
          metContactRole: metContactRole || null,
          metContactPhone: metContactPhone || null,
          visitNotes: visitNotes || null,
          nextAction,
          nextFollowUpAt: parsedFollowUp,
        },
      });

      // Update lead's status, contactedAt/qualifiedAt stageDates, and enrichment log
      const summaryTag = `Site Visit Completed (${siteReadiness}) · Products: ${productRequirements.length} items · Measurements: ${measurements.length} rooms`;
      const existingRaw = (existingVisit.lead.rawIntelligence as Record<string, any>) || {};
      const existingStageDates = (existingRaw.leadStageDates as Record<string, string>) || {};
      const nowIso = new Date().toISOString();
      const nextStatus = existingVisit.lead.status === 'NEW' ? 'QUALIFIED' : existingVisit.lead.status;

      await prisma.leadEngineItem.update({
        where: { id: existingVisit.leadId },
        data: {
          status: nextStatus,
          nextFollowUpAt: parsedFollowUp || existingVisit.lead.nextFollowUpAt,
          enrichmentLog: `${existingVisit.lead.enrichmentLog || ''} · [${summaryTag}]`.trim(),
          rawIntelligence: {
            ...existingRaw,
            leadStageDates: {
              ...existingStageDates,
              contactedAt: existingStageDates.contactedAt || nowIso,
              ...(nextStatus === 'QUALIFIED' ? { qualifiedAt: existingStageDates.qualifiedAt || nowIso } : {}),
            },
          },
        },
      });

      sendPushToAdmins(
        'siteVisitCompleted',
        {
          title: 'Site Visit Inspection Completed',
          body: `${existingVisit.lead.companyName} · ${siteReadiness} · ${productRequirements.length} products (by ${session.name || 'Field Agent'})`,
          data: {
            type: 'SITE_VISIT_COMPLETED',
            leadId: existingVisit.leadId,
            visitId: completedVisit.id,
          },
        },
        session.userId
      ).catch(() => {});

      return NextResponse.json({
        success: true,
        message: 'Site visit inspection report saved successfully',
        visit: completedVisit,
      });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error('Telephony site-visits POST error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
