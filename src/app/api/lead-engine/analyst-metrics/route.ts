import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isManagerOrAdminRole } from '@/lib/lead-engine/lead-rules';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { toSecureMediaUrl } from '@/lib/telephony/supabase-storage';

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export async function GET(req: Request) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.teamActivity');
    if (errorResponse) return errorResponse;
    const session = ctx.session;

    const isAdmin = isManagerOrAdminRole(session.role);

    // 1. Fetch call sessions with lead, job zone, and user/rep context
    const sessionWhere: any = {};
    if (!isAdmin) {
      sessionWhere.userId = session.userId;
    }

    const leadWhere: any = {};
    if (!isAdmin && session.employeeId) {
      leadWhere.assignedToId = session.employeeId;
    } else if (!isAdmin) {
      leadWhere.assignedToId = 'unassigned_blocked';
    }

    const visitWhere: any = {};
    if (!isAdmin && session.employeeId) {
      visitWhere.repId = session.employeeId;
    } else if (!isAdmin) {
      visitWhere.repId = 'unassigned_blocked';
    }

    const [sessions, assignedLeads, siteVisits, activeReps, dutyLogs] = await Promise.all([
      prisma.telephonyCallSession.findMany({
        where: sessionWhere,
        orderBy: { createdAt: 'desc' },
        take: 250,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              role: true,
              employeeId: true,
            },
          },
          rep: {
            select: {
              id: true,
              name: true,
              employeeCode: true,
              designation: true,
            },
          },
          lead: {
            select: {
              id: true,
              leadCode: true,
              companyName: true,
              status: true,
              leadTier: true,
              category: true,
              city: true,
              address: true,
              assignedToId: true,
              assignedTo: {
                select: { id: true, name: true, employeeCode: true },
              },
              job: {
                select: { zone: true },
              },
            },
          },
        },
      }),
      prisma.leadEngineItem.findMany({
        where: leadWhere,
        select: {
          id: true,
          status: true,
          category: true,
          city: true,
          address: true,
          leadTier: true,
          assignedToId: true,
          assignedTo: {
            select: { id: true, name: true, employeeCode: true, designation: true },
          },
          job: {
            select: { zone: true },
          },
        },
      }),
      prisma.leadSiteVisit.findMany({
        where: visitWhere,
        orderBy: { createdAt: 'desc' },
        take: 60,
        include: {
          lead: {
            select: {
              id: true,
              leadCode: true,
              companyName: true,
              city: true,
              address: true,
              assignedTo: {
                select: { id: true, name: true, employeeCode: true },
              },
            },
          },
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
      }),
      prisma.employee.findMany({
        where: {
          isActive: true,
          user: { role: { in: ['SALES', 'MANAGER', 'LEAD_ANALYST'] } },
        },
        select: {
          id: true,
          employeeCode: true,
          name: true,
          isOnDuty: true,
          dutyStartedAt: true,
          dutyEndedAt: true,
          lastDutyDurationMins: true,
          lastActiveAt: true,
          lastKnownLat: true,
          lastKnownLng: true,
          user: {
            select: { id: true, username: true, role: true },
          },
        },
      }),
      prisma.agentActivityLog.findMany({
        where: {
          eventType: { in: ['DUTY_STARTED', 'DUTY_ENDED', 'LOGIN', 'LOGOUT', 'DNC_BLOCKED_AUTO_SMS'] },
          ...(isAdmin
            ? {}
            : {
                OR: [
                  { userId: session.userId },
                  ...(session.employeeId ? [{ employeeId: session.employeeId }] : []),
                ],
              }),
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
        select: {
          id: true,
          employeeId: true,
          employeeName: true,
          eventType: true,
          description: true,
          lat: true,
          lng: true,
          createdAt: true,
        },
      }),
    ]);

    const todayStr = new Date().toISOString().split('T')[0];

    let totalDurationSeconds = 0;
    let callsToday = 0;
    let connectedCalls = 0;
    let missedCalls = 0;
    let recordingsCount = 0;
    let transcribedCount = 0;

    const dispositionCounts: Record<string, number> = {};
    const locationMap: Record<
      string,
      {
        location: string;
        zone: string;
        city: string;
        leadsCount: number;
        callsCount: number;
        connectedCalls: number;
        talkTimeSeconds: number;
        sampleAddresses: string[];
      }
    > = {};
    const categoryMap: Record<
      string,
      { category: string; leadsCount: number; callsCount: number; connectedCalls: number }
    > = {};

    const analystMap: Record<
      string,
      {
        userId: string;
        employeeId: string | null;
        employeeCode: string | null;
        name: string;
        username: string;
        role: string;
        totalCalls: number;
        callsToday: number;
        connectedCalls: number;
        missedCalls: number;
        recordingsCount: number;
        transcribedCount: number;
        totalSeconds: number;
        lastCallAt: string | null;
        outcomes: Record<string, number>;
        assignedLeadsCount: number;
        convertedCount: number;
        qualifiedCount: number;
        interestedCount: number;
        followUpCount: number;
        disqualifiedCount: number;
        pipelineBreakdown: Record<string, number>;
        zones: Record<string, number>;
      }
    > = {};

    const ensureAnalyst = (key: string, meta: { employeeId?: string | null; employeeCode?: string | null; name: string; username: string; role: string }) => {
      if (!analystMap[key]) {
        analystMap[key] = {
          userId: key,
          employeeId: meta.employeeId || null,
          employeeCode: meta.employeeCode || null,
          name: meta.name,
          username: meta.username,
          role: meta.role,
          totalCalls: 0,
          callsToday: 0,
          connectedCalls: 0,
          missedCalls: 0,
          recordingsCount: 0,
          transcribedCount: 0,
          totalSeconds: 0,
          lastCallAt: null,
          outcomes: {},
          assignedLeadsCount: 0,
          convertedCount: 0,
          qualifiedCount: 0,
          interestedCount: 0,
          followUpCount: 0,
          disqualifiedCount: 0,
          pipelineBreakdown: {},
          zones: {},
        };
      }
      return analystMap[key];
    };

    const ensureLocation = (zoneRaw?: string | null, cityRaw?: string | null) => {
      const city = (cityRaw || 'Ahmedabad').trim();
      const zone = (zoneRaw || city || 'Unassigned Zone').trim();
      const key = `${zone}__${city}`;
      if (!locationMap[key]) {
        locationMap[key] = {
          location: zone === city ? city : `${zone}, ${city}`,
          zone,
          city,
          leadsCount: 0,
          callsCount: 0,
          connectedCalls: 0,
          talkTimeSeconds: 0,
          sampleAddresses: [],
        };
      }
      return locationMap[key];
    };

    const ensureCategory = (catRaw?: string | null) => {
      const cat = (catRaw || 'OTHER').trim();
      if (!categoryMap[cat]) {
        categoryMap[cat] = { category: cat, leadsCount: 0, callsCount: 0, connectedCalls: 0 };
      }
      return categoryMap[cat];
    };

    // Process assigned leads for pipeline & location coverage
    let totalAssignedLeads = 0;
    const empIdToAnalystKey: Record<string, string> = {};

    const resolveSessionAnalyst = (s: any) => {
      const empId = s.rep?.id || s.user?.employeeId || s.lead?.assignedToId || null;
      const employeeCode = s.rep?.employeeCode || s.lead?.assignedTo?.employeeCode || null;
      const name = s.user?.name || s.rep?.name || s.lead?.assignedTo?.name || 'Unassigned Rep';
      const username = s.user?.username || (employeeCode ? employeeCode.toLowerCase() : 'unassigned');
      const role = s.user?.role || 'LEAD_ANALYST';
      const key = s.user?.id || (empId ? `emp_${empId}` : 'unassigned');
      return { key, empId, employeeCode, name, username, role };
    };

    sessions.forEach(s => {
      const resolved = resolveSessionAnalyst(s);
      if (resolved.empId) empIdToAnalystKey[resolved.empId] = resolved.key;
    });

    assignedLeads.forEach(l => {
      const loc = ensureLocation(l.job?.zone, l.city);
      loc.leadsCount++;
      if (l.address && loc.sampleAddresses.length < 3 && !loc.sampleAddresses.includes(l.address)) {
        loc.sampleAddresses.push(l.address);
      }

      const cat = ensureCategory(l.category);
      cat.leadsCount++;

      if (l.assignedToId && l.assignedTo) {
        totalAssignedLeads++;
        const analystKey = empIdToAnalystKey[l.assignedToId] || `emp_${l.assignedToId}`;
        const a = ensureAnalyst(analystKey, {
          employeeId: l.assignedToId,
          employeeCode: l.assignedTo.employeeCode,
          name: l.assignedTo.name,
          username: l.assignedTo.employeeCode.toLowerCase(),
          role: 'LEAD_ANALYST',
        });
        a.assignedLeadsCount++;
        const st = l.status || 'NEW';
        a.pipelineBreakdown[st] = (a.pipelineBreakdown[st] || 0) + 1;
        if (st === 'CONVERTED') a.convertedCount++;
        if (st === 'QUALIFIED') a.qualifiedCount++;
        if (st === 'INTERESTED') a.interestedCount++;
        if (st === 'FOLLOW_UP') a.followUpCount++;
        if (st === 'DISQUALIFIED') a.disqualifiedCount++;

        const zoneLabel = (l.job?.zone || l.city || 'Ahmedabad').trim();
        a.zones[zoneLabel] = (a.zones[zoneLabel] || 0) + 1;
      }
    });

    // Process call sessions
    sessions.forEach(s => {
      const duration = s.durationSeconds || 0;
      totalDurationSeconds += duration;

      const callDateStr = s.createdAt.toISOString().split('T')[0];
      if (callDateStr === todayStr) callsToday++;

      const isConnected = duration > 0 || Boolean(s.recordingUrl);
      if (isConnected) connectedCalls++;
      else missedCalls++;

      if (s.recordingUrl) recordingsCount++;
      if (s.transcription) transcribedCount++;

      const outcome = s.outcome || s.detectedOutcome || (s.status === 'ENDED' ? 'COMPLETED' : s.status);
      dispositionCounts[outcome] = (dispositionCounts[outcome] || 0) + 1;

      const resolved = resolveSessionAnalyst(s);
      const callerKey = empIdToAnalystKey[resolved.empId || ''] || resolved.key;
      const a = ensureAnalyst(callerKey, {
        employeeId: resolved.empId,
        employeeCode: resolved.employeeCode,
        name: resolved.name,
        username: resolved.username,
        role: resolved.role,
      });

      a.totalCalls++;
      a.totalSeconds += duration;
      if (callDateStr === todayStr) a.callsToday++;
      if (isConnected) a.connectedCalls++;
      else a.missedCalls++;
      if (s.recordingUrl) a.recordingsCount++;
      if (s.transcription) a.transcribedCount++;
      a.outcomes[outcome] = (a.outcomes[outcome] || 0) + 1;

      if (!a.lastCallAt || new Date(s.createdAt) > new Date(a.lastCallAt)) {
        a.lastCallAt = s.createdAt.toISOString();
      }

      if (s.lead) {
        const loc = ensureLocation(s.lead.job?.zone, s.lead.city);
        loc.callsCount++;
        if (isConnected) loc.connectedCalls++;
        loc.talkTimeSeconds += duration;

        const cat = ensureCategory(s.lead.category);
        cat.callsCount++;
        if (isConnected) cat.connectedCalls++;
      }
    });

    const repDutyByEmpId = new Map<string, any>();
    activeReps.forEach(rep => {
      repDutyByEmpId.set(rep.id, rep);
      if (rep.user) {
        empIdToAnalystKey[rep.id] = rep.user.id;
        ensureAnalyst(rep.user.id, {
          employeeId: rep.id,
          employeeCode: rep.employeeCode,
          name: rep.name,
          username: rep.user.username,
          role: rep.user.role,
        });
      }
    });

    const analysts = Object.values(analystMap)
      .map(a => {
        const repDuty = a.employeeId ? repDutyByEmpId.get(a.employeeId) : null;
        return {
          ...a,
          isOnDuty: Boolean(repDuty?.isOnDuty),
          dutyStartedAt: repDuty?.dutyStartedAt?.toISOString() ?? null,
          dutyEndedAt: repDuty?.dutyEndedAt?.toISOString() ?? null,
          lastDutyDurationMins: repDuty?.lastDutyDurationMins ?? null,
          lastActiveAt: repDuty?.lastActiveAt?.toISOString() ?? null,
          formattedTotalTime: formatDuration(a.totalSeconds),
          avgDuration: a.totalCalls > 0 ? formatDuration(Math.round(a.totalSeconds / a.totalCalls)) : '0s',
          connectRate: a.totalCalls > 0 ? Math.round((a.connectedCalls / a.totalCalls) * 100) : 0,
          topZones: Object.entries(a.zones)
            .sort((x, y) => y[1] - x[1])
            .slice(0, 6)
            .map(([zone, count]) => ({ zone, count })),
        };
      })
      .sort((a, b) => Number(b.isOnDuty) - Number(a.isOnDuty) || b.totalCalls - a.totalCalls || b.assignedLeadsCount - a.assignedLeadsCount);

    const locationBreakdown = Object.values(locationMap)
      .map(l => ({
        ...l,
        formattedTalkTime: formatDuration(l.talkTimeSeconds),
      }))
      .sort((a, b) => b.callsCount - a.callsCount || b.leadsCount - a.leadsCount);

    const totalSessionsCount = sessions.length;
    const outcomeBreakdown = Object.entries(dispositionCounts)
      .map(([outcome, count]) => ({
        outcome,
        count,
        percentage: totalSessionsCount > 0 ? Math.round((count / totalSessionsCount) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const categoryBreakdown = Object.values(categoryMap).sort(
      (a, b) => b.leadsCount - a.leadsCount || b.callsCount - a.callsCount
    );

    const resolveSessionSeconds = (s: any): number => {
      if (s.recordingDuration && s.recordingDuration > 0) return s.recordingDuration;
      if (s.durationSeconds && s.durationSeconds > 0) return s.durationSeconds;
      if (s.connectedAt && s.endedAt) {
        const diff = Math.round((new Date(s.endedAt).getTime() - new Date(s.connectedAt).getTime()) / 1000);
        if (diff > 0) return diff;
      }
      return 0;
    };

    // Sessions are ordered createdAt DESC, so first entry per leadId is the latest call for that lead
    const latestLeadCallSeconds: Record<string, number> = {};
    sessions.forEach(s => {
      if (s.leadId && latestLeadCallSeconds[s.leadId] === undefined) {
        latestLeadCallSeconds[s.leadId] = resolveSessionSeconds(s);
      }
    });

    const sitePhotosCount = siteVisits.reduce((acc, v) => acc + (v.photos?.length || 0), 0);

    return NextResponse.json({
      success: true,
      summary: {
        totalCalls: sessions.length,
        callsToday,
        connectedCalls,
        missedCalls,
        recordingsCount,
        transcribedCount,
        totalAssignedLeads,
        siteVisitsCount: siteVisits.length,
        sitePhotosCount,
        totalDurationSeconds,
        formattedTotalDuration: formatDuration(totalDurationSeconds),
        dispositionCounts,
      },
      analysts,
      dutyLogs: dutyLogs.map(d => ({
        id: d.id,
        employeeId: d.employeeId,
        employeeName: d.employeeName,
        eventType: d.eventType,
        description: d.description,
        lat: d.lat,
        lng: d.lng,
        createdAt: d.createdAt.toISOString(),
      })),
      locationBreakdown,
      outcomeBreakdown,
      categoryBreakdown,
      siteVisits: siteVisits.map(v => ({
        id: v.id,
        visitCode: v.visitCode,
        status: v.status,
        scheduledAt: v.scheduledAt.toISOString(),
        checkedInAt: v.checkedInAt ? v.checkedInAt.toISOString() : null,
        checkedOutAt: v.checkedOutAt ? v.checkedOutAt.toISOString() : null,
        checkInAddress: v.checkInAddress,
        isGeofenceVerified: v.isGeofenceVerified,
        propertyType: v.propertyType,
        siteReadiness: v.siteReadiness,
        metContactName: v.metContactName,
        metContactRole: v.metContactRole,
        metContactPhone: v.metContactPhone,
        visitNotes: v.visitNotes,
        nextAction: v.nextAction,
        productRequirements: Array.isArray(v.productRequirements) ? v.productRequirements : [],
        measurements: Array.isArray(v.measurements) ? v.measurements : [],
        liftAvailable: v.liftAvailable,
        loadingBayAccess: v.loadingBayAccess,
        powerReady: v.powerReady,
        floorPlanAvailable: v.floorPlanAvailable,
        leadId: v.leadId,
        leadCode: v.lead?.leadCode || null,
        companyName: v.lead?.companyName || 'Lead Account',
        city: v.lead?.city || null,
        repName: v.rep?.name || v.lead?.assignedTo?.name || 'Unassigned Rep',
        repCode: v.rep?.employeeCode || v.lead?.assignedTo?.employeeCode || null,
        photos: v.photos || [],
      })),
      recentCalls: sessions.slice(0, 60).map(s => {
        const ownSeconds = resolveSessionSeconds(s);
        const latestSeconds = s.leadId ? (latestLeadCallSeconds[s.leadId] ?? ownSeconds) : ownSeconds;
        const cleanOwnFormatted =
          s.durationFormatted && s.durationFormatted !== 'Recorded' && ownSeconds > 0
            ? s.durationFormatted
            : formatDuration(ownSeconds);

        const resolved = resolveSessionAnalyst(s);
        return {
          id: s.id,
          sessionCode: s.sessionCode,
          callerName: resolved.name,
          callerUsername: resolved.username,
          companyName: s.companyName,
          leadCode: s.lead?.leadCode || null,
          leadId: s.leadId,
          assignedToName: s.lead?.assignedTo?.name || null,
          city: s.lead?.city || null,
          zone: s.lead?.job?.zone || null,
          address: s.lead?.address || null,
          phoneNumber: s.phoneNumber,
          status: s.status,
          durationFormatted: cleanOwnFormatted,
          durationSeconds: ownSeconds,
          latestLeadDurationSeconds: latestSeconds,
          latestLeadDurationFormatted: formatDuration(latestSeconds),
          isRecorded: Boolean(s.recordingUrl),
          outcome: s.outcome || s.detectedOutcome || s.status,
          recordingUrl: toSecureMediaUrl(s.recordingUrl),
          transcription: s.transcription,
          aiSummary: s.aiSummary,
          quickNotes: s.quickNotes,
          connectedAt: s.connectedAt ? s.connectedAt.toISOString() : null,
          endedAt: s.endedAt ? s.endedAt.toISOString() : null,
          createdAt: s.createdAt.toISOString(),
        };
      }),
    });
  } catch (err: any) {
    console.error('Analyst metrics API error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
