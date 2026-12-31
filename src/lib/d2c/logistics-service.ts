import { prisma } from '@/lib/prisma';
import { logD2cAudit } from './audit';
import { sendD2cEmail, sendD2cSms } from './notify-service';
import { issueOrderDocumentTx } from './orders-service';
import { sendPushToUsers } from '@/lib/telephony/fcm';
import {
  DEFAULT_INSTALL_CHECKLIST,
  generateHandoverOtp,
  normalizeInstallChecklist,
  validateInstallCompletion,
  validateInstallStatusTransition,
  validateRescheduleSlot,
} from './delivery-rules';

export async function getLogisticsBoardData() {
  const [schedule, partners, crew, vehicles] = await Promise.all([
    prisma.d2cOrder.findMany({
      where: {
        status: {
          in: [
            'confirmed',
            'in_production',
            'ready_to_ship',
            'out_for_installation',
            'installed',
          ],
        },
      },
      take: 150,
      orderBy: [{ installDate: 'asc' }, { placedAt: 'desc' }],
      include: {
        lines: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            title: true,
            sizeLabel: true,
            shadeName: true,
            qty: true,
            photoUrl: true,
            currentStageIndex: true,
          },
        },
        installAssignment: {
          include: {
            vehicle: true,
            partner: true,
          },
        },
        erpJobOrder: {
          select: {
            id: true,
            jobNumber: true,
            status: true,
            productionStatus: true,
          },
        },
        tickets: {
          where: { status: { not: 'Resolved' } },
          select: { id: true, ticketCode: true, topic: true, status: true },
        },
      },
    }),
    prisma.d2cLogisticsPartner.findMany({ orderBy: { name: 'asc' } }),
    prisma.d2cLogisticsCrew.findMany({ orderBy: { name: 'asc' } }),
    prisma.d2cLogisticsVehicle.findMany({ orderBy: { number: 'asc' } }),
  ]);

  const crewMap = new Map(crew.map((c) => [c.id, c]));
  const todayIso = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

  const enrichedSchedule = schedule.map((o) => {
    const a = o.installAssignment;
    const assignedCrew = (a?.crewIds || [])
      .map((cid) => crewMap.get(cid))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    return {
      ...o,
      assignedCrew,
      checklist: normalizeInstallChecklist(a?.checklistJson),
    };
  });

  const kpis = {
    todayCount: enrichedSchedule.filter((o) => o.installDate === todayIso && o.status !== 'installed').length,
    unassignedCount: enrichedSchedule.filter((o) => !o.installAssignment && o.status !== 'installed').length,
    inTransitOrSiteCount: enrichedSchedule.filter((o) =>
      ['in_transit', 'arrived', 'installing'].includes(o.installAssignment?.status || '')
    ).length,
    issueCount: enrichedSchedule.filter((o) => o.installAssignment?.status === 'issue_reported').length,
    installedCount: enrichedSchedule.filter((o) => o.status === 'installed' || o.installAssignment?.status === 'installed').length,
  };

  return { schedule: enrichedSchedule, partners, crew, vehicles, todayIso, kpis };
}

export async function assignInstallResources(input: {
  orderId: string;
  crewIds: string[];
  vehicleId: string | null;
  partnerId: string | null;
  actor: { userId: string; name: string };
}) {
  const existing = await prisma.d2cInstallAssignment.findUnique({
    where: { orderId: input.orderId },
  });
  const otpCode = existing?.deliveryOtpCode || generateHandoverOtp();
  const checklistJson =
    existing && Array.isArray(existing.checklistJson) && existing.checklistJson.length > 0
      ? existing.checklistJson
      : (DEFAULT_INSTALL_CHECKLIST as unknown as object);

  const assignment = await prisma.d2cInstallAssignment.upsert({
    where: { orderId: input.orderId },
    create: {
      orderId: input.orderId,
      crewIds: input.crewIds,
      vehicleId: input.vehicleId,
      partnerId: input.partnerId,
      status: 'scheduled',
      deliveryOtpCode: otpCode,
      checklistJson,
      updatedById: input.actor.userId,
      updatedByName: input.actor.name,
    },
    update: {
      crewIds: input.crewIds,
      vehicleId: input.vehicleId,
      partnerId: input.partnerId,
      deliveryOtpCode: otpCode,
      updatedById: input.actor.userId,
      updatedByName: input.actor.name,
    },
  });

  await logD2cAudit({
    actorUserId: input.actor.userId,
    actorName: input.actor.name,
    area: 'Logistics',
    action: `Assigned install crew/vehicle to ${input.orderId}`,
    entity: 'install',
    entityId: input.orderId,
    after: { crewIds: input.crewIds, vehicleId: input.vehicleId, partnerId: input.partnerId },
  });

  await notifyAssignedDeliveryResources(input).catch(() => {});

  return assignment;
}

async function notifyAssignedDeliveryResources(input: {
  orderId: string;
  crewIds: string[];
  actor: { userId: string; name: string };
}): Promise<void> {
  const last10Digits = (value?: string | null): string => {
    const digits = String(value || '').replace(/\D/g, '');
    return digits.length >= 10 ? digits.slice(-10) : digits;
  };

  const [adminUsers, assignedCrew] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ['SUPER_ADMIN', 'MANAGER'] } },
      select: { id: true },
    }),
    input.crewIds.length > 0
      ? prisma.d2cLogisticsCrew.findMany({
          where: { id: { in: input.crewIds } },
          select: { id: true, name: true, mobile: true },
        })
      : Promise.resolve([]),
  ]);

  const targetUserIds = new Set<string>(adminUsers.map((u) => u.id));
  const crewPhones = new Set(
    assignedCrew.map((c) => last10Digits(c.mobile)).filter((d) => d.length === 10)
  );
  const crewNames = new Set(
    assignedCrew.map((c) => c.name.trim().toLowerCase()).filter(Boolean)
  );

  if (crewPhones.size > 0 || crewNames.size > 0) {
    const employees = await prisma.employee.findMany({
      where: { isActive: true, user: { isNot: null } },
      select: {
        id: true,
        name: true,
        phone: true,
        user: { select: { id: true } },
      },
    });
    for (const emp of employees) {
      if (!emp.user?.id) continue;
      const empPhone = last10Digits(emp.phone);
      const empName = emp.name.trim().toLowerCase();
      if (
        (empPhone.length === 10 && crewPhones.has(empPhone)) ||
        (empName && crewNames.has(empName))
      ) {
        targetUserIds.add(emp.user.id);
      }
    }
  }

  const names = assignedCrew.map((c) => c.name.trim()).filter(Boolean);
  const body =
    names.length > 0
      ? `Order ${input.orderId} assigned to ${names.join(', ')} by ${input.actor.name}`
      : `Order ${input.orderId} delivery resources updated by ${input.actor.name}`;

  await sendPushToUsers(Array.from(targetUserIds), {
    title: 'Delivery Crew Assigned',
    body,
    data: {
      type: 'DELIVERY_ASSIGNED',
      orderId: input.orderId,
      route: '/app/delivery',
    },
  });
}

export async function updateInstallExecution(input: {
  orderId: string;
  nextStatus?: string;
  otpInput?: string;
  checklist?: unknown;
  beforePhotoUrls?: string[];
  afterPhotoUrls?: string[];
  customerSignName?: string;
  customerRating?: number | null;
  customerFeedback?: string;
  crewNotes?: string;
  snagNotes?: string;
  adminOverride?: boolean;
  actor: { userId: string; name: string; role: string };
}) {
  const order = await prisma.d2cOrder.findUnique({
    where: { id: input.orderId },
    include: { installAssignment: true, lines: true },
  });
  if (!order) {
    return { ok: false as const, status: 404, error: 'Order not found.' };
  }

  let assignment = order.installAssignment;
  if (!assignment) {
    assignment = await prisma.d2cInstallAssignment.create({
      data: {
        orderId: order.id,
        status: 'scheduled',
        deliveryOtpCode: generateHandoverOtp(),
        checklistJson: DEFAULT_INSTALL_CHECKLIST as unknown as object,
        updatedById: input.actor.userId,
        updatedByName: input.actor.name,
      },
    });
  }

  const nextStatus = input.nextStatus || assignment.status;
  if (input.nextStatus && input.nextStatus !== assignment.status) {
    const tCheck = validateInstallStatusTransition(assignment.status, nextStatus);
    if (!tCheck.ok) {
      return { ok: false as const, status: 400, error: tCheck.error };
    }
  }

  const mergedChecklist =
    input.checklist !== undefined
      ? normalizeInstallChecklist(input.checklist)
      : normalizeInstallChecklist(assignment.checklistJson);

  let otpVerifiedAt = assignment.otpVerifiedAt;
  if (input.otpInput && !otpVerifiedAt && assignment.deliveryOtpCode) {
    const cleanOtp = String(input.otpInput).replace(/\D/g, '');
    if (cleanOtp === assignment.deliveryOtpCode) {
      otpVerifiedAt = new Date();
    } else if (nextStatus !== 'installed') {
      return { ok: false as const, status: 400, error: 'Handover OTP does not match customer order OTP.' };
    }
  }

  const isSuperAdmin = input.actor.role === 'SUPER_ADMIN';
  if (nextStatus === 'installed') {
    const compCheck = validateInstallCompletion({
      expectedOtp: assignment.deliveryOtpCode,
      otpInput: input.otpInput,
      otpVerifiedAt,
      checklist: mergedChecklist,
      customerSignName: input.customerSignName ?? assignment.customerSignName,
      adminOverride: Boolean(input.adminOverride && isSuperAdmin),
    });
    if (!compCheck.ok) {
      return { ok: false as const, status: 400, error: compCheck.error };
    }
    if (compCheck.otpVerifiedNow && !otpVerifiedAt) {
      otpVerifiedAt = new Date();
    }
  }

  const now = new Date();
  const safeRating =
    input.customerRating !== undefined && input.customerRating !== null
      ? Math.max(1, Math.min(5, Math.round(Number(input.customerRating))))
      : assignment.customerRating;

  const updatedAssignment = await prisma.$transaction(async (tx) => {
    const saved = await tx.d2cInstallAssignment.update({
      where: { orderId: order.id },
      data: {
        status: nextStatus,
        checklistJson: mergedChecklist as unknown as object,
        otpVerifiedAt,
        ...(input.beforePhotoUrls !== undefined ? { beforePhotoUrls: input.beforePhotoUrls } : {}),
        ...(input.afterPhotoUrls !== undefined ? { afterPhotoUrls: input.afterPhotoUrls } : {}),
        ...(input.customerSignName !== undefined
          ? {
              customerSignName: input.customerSignName.trim() || null,
              customerSignConfirmed: Boolean(input.customerSignName.trim()),
            }
          : {}),
        customerRating: safeRating,
        ...(input.customerFeedback !== undefined
          ? { customerFeedback: input.customerFeedback.replaceAll('\u2014', '·').trim() || null }
          : {}),
        ...(input.crewNotes !== undefined
          ? { crewNotes: input.crewNotes.replaceAll('\u2014', '·').trim() || null }
          : {}),
        ...(input.snagNotes !== undefined
          ? { snagNotes: input.snagNotes.replaceAll('\u2014', '·').trim() || null }
          : {}),
        ...(nextStatus === 'in_transit' && !assignment.dispatchedAt ? { dispatchedAt: now } : {}),
        ...(nextStatus === 'arrived' && !assignment.arrivedAt ? { arrivedAt: now } : {}),
        ...(nextStatus === 'installed' ? { completedAt: now } : {}),
        updatedById: input.actor.userId,
        updatedByName: input.actor.name,
      },
    });

    if (nextStatus === 'in_transit' && order.status === 'ready_to_ship') {
      await tx.d2cOrder.update({
        where: { id: order.id },
        data: { status: 'out_for_installation' },
      });
      await tx.d2cOrderLine.updateMany({
        where: { orderId: order.id },
        data: { currentStageIndex: 5 },
      });
      await issueOrderDocumentTx(tx, 'invoice', order.id);
      if (order.erpJobOrderId) {
        await tx.jobOrder.update({
          where: { id: order.erpJobOrderId },
          data: { status: 'In Progress', productionStatus: 'Out for Delivery' },
        });
      }
    }

    if (nextStatus === 'installed' && order.status !== 'installed' && order.status !== 'cancelled') {
      await tx.d2cOrder.update({
        where: { id: order.id },
        data: { status: 'installed' },
      });
      await tx.d2cOrderLine.updateMany({
        where: { orderId: order.id },
        data: { currentStageIndex: 6 },
      });
      await issueOrderDocumentTx(tx, 'invoice', order.id);
      if (order.erpJobOrderId) {
        await tx.jobOrder.update({
          where: { id: order.erpJobOrderId },
          data: { status: 'Completed', productionStatus: 'Completed' },
        });
      }
      await tx.d2cOrderNote.create({
        data: {
          orderId: order.id,
          authorId: input.actor.userId,
          authorName: input.actor.name,
          text: `Installation completed and signed off by ${input.customerSignName || 'Admin'}.`,
        },
      });
    }

    return saved;
  });

  await logD2cAudit({
    actorUserId: input.actor.userId,
    actorName: input.actor.name,
    area: 'Logistics',
    action: `Updated installation for ${order.id} (${nextStatus})`,
    entity: 'install',
    entityId: order.id,
    after: { status: nextStatus, otpVerified: Boolean(otpVerifiedAt) },
  });

  if (nextStatus === 'in_transit') {
    await sendD2cSms(order.mobile, 'install_scheduled', {
      order: order.id,
      day: order.installDate || 'Today',
      time: order.installTime || '',
    });
  } else if (nextStatus === 'installed') {
    await sendD2cEmail({
      to: order.customerEmail,
      subject: `Installation Completed for ${order.id} · D'furn`,
      text: `Thank you for choosing D'furn! Installation for order ${order.id} is complete. Your Tax Invoice and 5-Year Warranty are available in My Account.`,
    });
  }

  return { ok: true as const, assignment: updatedAssignment };
}

export async function rescheduleOrderInstallation(input: {
  orderId: string;
  installDate: string;
  installTime: string;
  reason: string;
  actor: { userId: string; name: string };
}) {
  const slotCheck = validateRescheduleSlot(input.installDate, input.installTime);
  if (!slotCheck.ok) {
    return { ok: false as const, status: 400, error: slotCheck.error };
  }
  const cleanReason = String(input.reason || 'Customer/operations reschedule')
    .replaceAll('\u2014', '·')
    .trim();

  const order = await prisma.d2cOrder.findUnique({ where: { id: input.orderId } });
  if (!order) {
    return { ok: false as const, status: 404, error: 'Order not found.' };
  }

  await prisma.$transaction(async (tx) => {
    await tx.d2cOrder.update({
      where: { id: order.id },
      data: {
        installDate: slotCheck.installDate,
        installTime: slotCheck.installTime,
      },
    });
    await tx.d2cInstallAssignment.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        status: 'scheduled',
        deliveryOtpCode: generateHandoverOtp(),
        checklistJson: DEFAULT_INSTALL_CHECKLIST as unknown as object,
        rescheduledCount: 1,
        rescheduleReason: cleanReason,
        updatedById: input.actor.userId,
        updatedByName: input.actor.name,
      },
      update: {
        status: 'scheduled',
        rescheduledCount: { increment: 1 },
        rescheduleReason: cleanReason,
        updatedById: input.actor.userId,
        updatedByName: input.actor.name,
      },
    });
    await tx.d2cOrderNote.create({
      data: {
        orderId: order.id,
        authorId: input.actor.userId,
        authorName: input.actor.name,
        text: `Install rescheduled to ${slotCheck.installDate} (${slotCheck.installTime}). Reason: ${cleanReason}`,
      },
    });
  });

  await logD2cAudit({
    actorUserId: input.actor.userId,
    actorName: input.actor.name,
    area: 'Logistics',
    action: `Rescheduled ${order.id} to ${slotCheck.installDate} ${slotCheck.installTime}`,
    entity: 'install',
    entityId: order.id,
  });

  await sendD2cSms(order.mobile, 'install_scheduled', {
    order: order.id,
    day: slotCheck.installDate,
    time: slotCheck.installTime,
  });

  return { ok: true as const };
}

export async function reportInstallationSnag(input: {
  orderId: string;
  topic: string;
  snagNotes: string;
  photoUrls?: string[];
  actor: { userId: string; name: string };
}) {
  const cleanNotes = String(input.snagNotes || '').replaceAll('\u2014', '·').trim();
  if (cleanNotes.length < 5) {
    return { ok: false as const, status: 400, error: 'Describe the site issue or damage (at least 5 characters).' };
  }

  const order = await prisma.d2cOrder.findUnique({ where: { id: input.orderId } });
  if (!order) {
    return { ok: false as const, status: 404, error: 'Order not found.' };
  }

  const ticketCode = `DF-TKT-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const cleanTopic = String(input.topic || 'Site Installation Snag').replaceAll('\u2014', '·').trim();

  await prisma.$transaction(async (tx) => {
    await tx.d2cInstallAssignment.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        status: 'issue_reported',
        deliveryOtpCode: generateHandoverOtp(),
        checklistJson: DEFAULT_INSTALL_CHECKLIST as unknown as object,
        snagNotes: cleanNotes,
        ...(input.photoUrls?.length ? { afterPhotoUrls: input.photoUrls } : {}),
        updatedById: input.actor.userId,
        updatedByName: input.actor.name,
      },
      update: {
        status: 'issue_reported',
        snagNotes: cleanNotes,
        updatedById: input.actor.userId,
        updatedByName: input.actor.name,
      },
    });

    await tx.d2cSupportTicket.create({
      data: {
        ticketCode,
        customerId: order.customerId,
        mobile: order.mobile,
        orderId: order.id,
        topic: cleanTopic,
        message: `[Crew Report by ${input.actor.name}] ${cleanNotes}`,
        preferredContact: 'call',
        status: 'Open',
      },
    });

    await tx.d2cOrderNote.create({
      data: {
        orderId: order.id,
        authorId: input.actor.userId,
        authorName: input.actor.name,
        text: `Snag reported (${ticketCode}): ${cleanNotes}`,
      },
    });

    await tx.erpInAppNotification.create({
      data: {
        roleTarget: 'SUPER_ADMIN',
        kind: 'SYSTEM',
        title: `Installation Snag on ${order.id}`,
        body: `${cleanTopic}: ${cleanNotes}`,
        href: `/d2c/logistics`,
        payloadJson: { orderId: order.id, ticketCode },
      },
    });
  });

  await logD2cAudit({
    actorUserId: input.actor.userId,
    actorName: input.actor.name,
    area: 'Logistics',
    action: `Reported installation snag on ${order.id} (${ticketCode})`,
    entity: 'install',
    entityId: order.id,
  });

  return { ok: true as const, ticketCode };
}
