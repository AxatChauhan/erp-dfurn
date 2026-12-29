import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  computeOrderPricing,
  computeSellingPaise,
  isVariantPriceVerified,
  type ActiveSetDef,
  type CouponCandidate,
  type OrderPricingLineInput,
} from './pricing-engine';
import {
  assertSlotHasCapacity,
  evaluatePaymentSettlement,
  generateD2cOrderId,
} from './checkout-rules';
import { issueOrderDocumentTx, syncOrderToErpJobTx } from './orders-service';
import { sendD2cEmail, sendD2cSms } from './notify-service';
import { notifyOrderArrivalAndMaterialCheck } from './order-arrival-alert';

function todayIstYmd(): string {
  const ist = new Date(Date.now() + 330 * 60_000);
  return ist.toISOString().slice(0, 10);
}

function addDaysIstYmd(days: number): string {
  const ist = new Date(Date.now() + 330 * 60_000 + days * 86_400_000);
  return ist.toISOString().slice(0, 10);
}

export interface DeliveryCheckPayload {
  serviceable: boolean;
  pin: string;
  tierName: string | null;
  note: string;
  leadDays: number;
  deliveryFeeInr: number;
  freeShippingThresholdInr: number;
  slots: Array<{
    date: string;
    times: Array<{ time: string; remaining: number; full: boolean }>;
  }>;
}

export async function checkDeliveryForPincode(rawPin: string): Promise<DeliveryCheckPayload> {
  const pin = String(rawPin || '').replace(/\D/g, '').slice(0, 6);
  const config = await prisma.d2cSiteConfig.findUnique({ where: { id: 'default' } });
  const thresholdInr = Math.round((config?.freeShippingThresholdPaise ?? 5000000) / 100);

  if (!/^[1-8]\d{5}$/.test(pin)) {
    return {
      serviceable: false,
      pin,
      tierName: null,
      note: 'Enter a valid 6-digit Indian pincode.',
      leadDays: 0,
      deliveryFeeInr: 0,
      freeShippingThresholdInr: thresholdInr,
      slots: [],
    };
  }

  const tiers = await prisma.d2cDeliveryTier.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
  });
  const matched = tiers.find((t) => t.pincodes.includes(pin));

  if (!matched) {
    await prisma.d2cUnservedPin.upsert({
      where: { pin },
      create: { pin, checks: 1, lastAt: new Date() },
      update: { checks: { increment: 1 }, lastAt: new Date() },
    });
    return {
      serviceable: false,
      pin,
      tierName: null,
      note: `Online checkout does not yet cover ${pin}. Submit a Custom Quote in Quote Bag and our freight team will arrange direct delivery.`,
      leadDays: 0,
      deliveryFeeInr: 0,
      freeShippingThresholdInr: thresholdInr,
      slots: [],
    };
  }

  const baseLead = config?.installLeadDays ?? 14;
  const leadDays = baseLead + matched.extraLeadDays;
  const perSlotCap = config?.perSlotCapacity ?? 2;
  const slotTimes = config?.installTimeSlots?.length
    ? config.installTimeSlots
    : ['10:00 AM to 1:00 PM', '2:00 PM to 5:00 PM'];

  const candidateDays = Array.from({ length: 5 }, (_, i) => addDaysIstYmd(leadDays + i));
  const booked = await prisma.d2cOrder.groupBy({
    by: ['installDate', 'installTime'],
    where: {
      installDate: { in: candidateDays },
      status: { not: 'cancelled' },
    },
    _count: { _all: true },
  });
  const bookedMap = new Map(
    booked.map((b) => [`${b.installDate}::${b.installTime}`, b._count._all])
  );

  const slots = candidateDays.map((date) => ({
    date,
    times: slotTimes.map((time) => {
      const used = bookedMap.get(`${date}::${time}`) ?? 0;
      const remaining = Math.max(0, perSlotCap - used);
      return { time, remaining, full: remaining === 0 };
    }),
  }));

  return {
    serviceable: true,
    pin,
    tierName: matched.name,
    note: matched.note || `${matched.name} · Installed in your room`,
    leadDays,
    deliveryFeeInr: Math.round(matched.deliveryFeePaise / 100),
    freeShippingThresholdInr: thresholdInr,
    slots,
  };
}

export interface CheckoutItemRequest {
  slug: string;
  sizeCode?: string;
  shadeCode?: string | null;
  swatchName?: string;
  qty: number;
  selectedOptions?: Record<string, string>;
}

export interface PlaceOrderInput {
  requestId: string;
  ip: string;
  customerId?: string | null;
  mobile: string;
  customerName: string;
  customerEmail?: string;
  buyerGstin?: string | null;
  couponCode?: string | null;
  installDate?: string | null;
  installTime?: string | null;
  trafficSource?: string | null;
  utmCampaign?: string | null;
  address: {
    line1: string;
    landmark?: string;
    city: string;
    state: string;
    stateCode: string;
    pincode: string;
    floor?: string;
    hasLift?: boolean;
  };
  items: CheckoutItemRequest[];
}

async function resolveServerOrderPricing(input: {
  items: CheckoutItemRequest[];
  pincode?: string | null;
  couponCode?: string | null;
  mobile?: string;
  stateCode?: string | null;
}) {
  const pin = String(input.pincode || '').replace(/\D/g, '').slice(0, 6);
  const tiers = await prisma.d2cDeliveryTier.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
  });
  const deliveryTier = pin ? tiers.find((t) => t.pincodes.includes(pin)) ?? null : null;

  const slugs = Array.from(new Set(input.items.map((i) => i.slug)));
  const [config, products, fabricBooks, shades, activeSetsDb, couponDb] = await Promise.all([
    prisma.d2cSiteConfig.findUnique({ where: { id: 'default' } }),
    prisma.d2cProduct.findMany({
      where: { slug: { in: slugs }, isPaused: false },
      include: {
        category: true,
        variants: { where: { isActive: true } },
      },
    }),
    prisma.d2cFabricBook.findMany({ where: { isActive: true } }),
    prisma.d2cShade.findMany({ where: { isHidden: false } }),
    prisma.d2cBundleSet.findMany({ where: { active: true } }),
    input.couponCode
      ? prisma.d2cCoupon.findUnique({ where: { code: input.couponCode.trim().toUpperCase() } })
      : Promise.resolve(null),
  ]);

  const productBySlug = new Map(products.map((p) => [p.slug, p]));
  const bookById = new Map(fabricBooks.map((b) => [b.id, b]));
  const shadeByCode = new Map(shades.map((s) => [s.code, s]));

  const pricingLines: OrderPricingLineInput[] = [];
  const lineSnapshots: Array<{
    productId: string;
    slug: string;
    title: string;
    hsnCode: string;
    sizeCode: string;
    sizeLabel: string;
    shadeCode: string | null;
    shadeName: string;
    shadeHex: string | null;
    isOwnFabric: boolean;
    mrpPaise: number | null;
    discountPct: number | null;
    photoUrl: string | null;
    selectedOptionsJson: Prisma.InputJsonValue;
  }> = [];

  for (const reqItem of input.items) {
    const product = productBySlug.get(reqItem.slug);
    if (!product || !product.category.isActive || product.category.showComingSoon) {
      return {
        ok: false as const,
        status: 400,
        error: `Product "${reqItem.slug}" is currently unavailable.`,
      };
    }

    const verifiedVariants = product.variants.filter(isVariantPriceVerified);
    const reqSize = reqItem.sizeCode || '';
    const isOwn = reqItem.shadeCode === 'OWN';
    const matchedShade = reqItem.shadeCode && !isOwn ? shadeByCode.get(reqItem.shadeCode) : undefined;

    const variant =
      (isOwn
        ? verifiedVariants.find((v) => (!reqSize || v.sizeCode === reqSize) && v.isOwnFabric)
        : verifiedVariants.find(
            (v) =>
              (!reqSize || v.sizeCode === reqSize) &&
              (!reqItem.shadeCode || v.shadeCode === reqItem.shadeCode)
          )) ??
      verifiedVariants.find((v) => !reqSize || v.sizeCode === reqSize) ??
      verifiedVariants[0];

    if (!variant || !variant.mrpPaise) {
      return {
        ok: false as const,
        status: 400,
        error: `Price is not verified yet for "${product.name}".`,
      };
    }

    const baseUnitPaise =
      variant.sellingPaise ?? computeSellingPaise(variant.mrpPaise, variant.discountPct);

    let bookTierSurchargePaise = 0;
    if (!isOwn && matchedShade && !product.offeredShadeCodes.includes(matchedShade.code)) {
      const book = bookById.get(matchedShade.fabricBookId);
      if (book && product.allowExtendedFabricBooks) {
        bookTierSurchargePaise = book.tierSurchargePaise;
      }
    }

    pricingLines.push({
      productId: product.id,
      slug: product.slug,
      categorySlug: product.category.slug,
      title: product.name,
      hsnCode: product.hsnCode || product.category.hsnCode || '9403',
      sizeCode: variant.sizeCode,
      shadeCode: reqItem.shadeCode || variant.shadeCode || 'STUDIO',
      qty: Math.max(1, Math.round(reqItem.qty)),
      baseUnitPaise,
      bookTierSurchargePaise,
      optionDeltasPaise: 0,
    });

    lineSnapshots.push({
      productId: product.id,
      slug: product.slug,
      title: product.name,
      hsnCode: product.hsnCode || product.category.hsnCode || '9403',
      sizeCode: variant.sizeCode,
      sizeLabel: variant.sizeLabel,
      shadeCode: matchedShade?.code ?? variant.shadeCode,
      shadeName: isOwn
        ? 'Your Own Fabric'
        : matchedShade?.name ?? reqItem.swatchName ?? variant.shadeName,
      shadeHex: matchedShade?.hex ?? null,
      isOwnFabric: isOwn,
      mrpPaise: variant.mrpPaise,
      discountPct: variant.discountPct,
      photoUrl: variant.cutoutImageUrl,
      selectedOptionsJson: (reqItem.selectedOptions || {}) as Prisma.InputJsonValue,
    });
  }

  let couponCandidate: CouponCandidate | null = null;
  if (couponDb) {
    const [usedCount, mobileUsedCount] = await Promise.all([
      prisma.d2cOrder.count({
        where: { couponCode: couponDb.code, status: { not: 'cancelled' } },
      }),
      input.mobile
        ? prisma.d2cOrder.count({
            where: {
              couponCode: couponDb.code,
              mobile: input.mobile,
              status: { not: 'cancelled' },
            },
          })
        : Promise.resolve(0),
    ]);
    couponCandidate = {
      code: couponDb.code,
      discountType: couponDb.discountType === 'flat' ? 'flat' : 'percent',
      pct: couponDb.pct,
      offPaise: couponDb.offPaise,
      capPaise: couponDb.capPaise,
      minOrderPaise: couponDb.minOrderPaise,
      fromDay: couponDb.fromDay,
      toDay: couponDb.toDay,
      maxUses: couponDb.maxUses,
      usedCount,
      perMobile: couponDb.perMobile,
      mobileUsedCount,
      mobile: couponDb.mobile,
      applicableCategorySlugs: couponDb.applicableCategorySlugs,
      applicableProductSlugs: couponDb.applicableProductSlugs,
      active: couponDb.active,
    };
  } else if (input.couponCode) {
    couponCandidate = null;
  }

  const activeSets: ActiveSetDef[] = activeSetsDb.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    discountType: s.discountType === 'flat' ? 'flat' : 'percent',
    discountPct: s.discountPct,
    discountOffPaise: s.discountOffPaise,
    pieces: Array.isArray(s.piecesJson)
      ? (s.piecesJson as Array<{ productId?: string; slug?: string; sizeCode?: string; qty?: number }>)
          .filter((p) => p.slug || p.productId)
          .map((p) => ({
            productId: p.productId,
            slug: p.slug || '',
            sizeCode: p.sizeCode,
            qty: Math.max(1, Number(p.qty || 1)),
          }))
      : [],
  }));

  const sellerStateCode = config?.sellerStateCode || '24';
  const buyerStateCode = input.stateCode || sellerStateCode;
  const priced = computeOrderPricing({
    lines: pricingLines,
    activeSets,
    coupon: couponCandidate,
    customerMobile: input.mobile || '0000000000',
    todayIst: todayIstYmd(),
    deliveryFeePaise: deliveryTier?.deliveryFeePaise ?? 0,
    freeShippingThresholdPaise: config?.freeShippingThresholdPaise ?? 5000000,
    sellerStateCode,
    buyerStateCode,
  });

  const missingCouponMsg =
    input.couponCode && !couponDb
      ? `Coupon "${input.couponCode.trim().toUpperCase()}" was not found.`
      : null;

  return {
    ok: true as const,
    config,
    deliveryTier,
    pin,
    buyerStateCode,
    priced,
    lineSnapshots,
    couponError: missingCouponMsg ?? priced.couponRejectionReason,
  };
}

export async function previewD2cOrderPricing(input: {
  items: CheckoutItemRequest[];
  pincode?: string | null;
  couponCode?: string | null;
  mobile?: string;
  stateCode?: string | null;
}) {
  if (!input.items.length) {
    return { ok: false as const, status: 400, error: 'Cart is empty.' };
  }
  const resolved = await resolveServerOrderPricing(input);
  if (!resolved.ok) return resolved;

  const { priced, couponError } = resolved;
  return {
    ok: true as const,
    subtotalInr: Math.round(priced.subtotalPaise / 100),
    setDiscountInr: Math.round(priced.setDiscountPaise / 100),
    appliedCouponCode: priced.appliedCouponCode,
    couponDiscountInr: Math.round(priced.couponDiscountPaise / 100),
    couponError,
    deliveryFeeInr: Math.round(priced.deliveryFeePaise / 100),
    gstInr: Math.round(priced.gst.totalGstPaise / 100),
    totalInr: Math.round(priced.totalPaise / 100),
    appliedSets: priced.appliedSets,
  };
}

export async function placeAtomicD2cOrder(input: PlaceOrderInput) {
  const existingByReq = await prisma.d2cOrder.findUnique({
    where: { requestId: input.requestId },
    include: { lines: true },
  });
  if (existingByReq) {
    return {
      ok: true as const,
      idempotent: true,
      order: existingByReq,
    };
  }

  // IP rate limit: max 15 checkouts per hour
  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const attempts = await prisma.d2cOrderAttempt.count({
    where: { ip: input.ip, createdAt: { gte: oneHourAgo } },
  });
  if (attempts >= 15) {
    return {
      ok: false as const,
      status: 429,
      error: 'Too many order attempts from this network. Please wait a few minutes.',
    };
  }
  await prisma.d2cOrderAttempt.create({ data: { ip: input.ip } });

  if (!input.items.length) {
    return { ok: false as const, status: 400, error: 'Cart cannot be empty.' };
  }

  const resolved = await resolveServerOrderPricing({
    items: input.items,
    pincode: input.address.pincode,
    couponCode: input.couponCode,
    mobile: input.mobile,
    stateCode: input.address.stateCode,
  });
  if (!resolved.ok) return resolved;

  if (!resolved.deliveryTier) {
    await prisma.d2cUnservedPin.upsert({
      where: { pin: resolved.pin },
      create: { pin: resolved.pin, checks: 1, lastAt: new Date() },
      update: { checks: { increment: 1 }, lastAt: new Date() },
    });
    return {
      ok: false as const,
      status: 400,
      error: `Pincode ${resolved.pin} is not enabled for online delivery yet. Use Custom Quote for direct delivery.`,
    };
  }

  if (input.couponCode && resolved.couponError) {
    return { ok: false as const, status: 400, error: resolved.couponError };
  }

  const { config, priced, lineSnapshots, buyerStateCode } = resolved;

  const perSlotCapacity = config?.perSlotCapacity ?? 2;

  try {
    const order = await prisma.$transaction(async (tx) => {
      if (input.installDate && input.installTime) {
        const lockKey = `d2c_slot:${input.installDate}:${input.installTime}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
        const bookedCount = await tx.d2cOrder.count({
          where: {
            installDate: input.installDate,
            installTime: input.installTime,
            status: { not: 'cancelled' },
          },
        });
        assertSlotHasCapacity(bookedCount, perSlotCapacity);
      }

      const seqCount = await tx.d2cOrder.count();
      const orderId = generateD2cOrderId(seqCount + 1);
      const cancelUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const defaultStages = [
        { name: 'Order Confirmed', status: 'pending' },
        { name: 'Frame & Fabrication', status: 'pending' },
        { name: 'Upholstery & Tailoring', status: 'pending' },
        { name: 'Quality Inspection', status: 'pending' },
        { name: 'Dispatch & Delivery', status: 'pending' },
        { name: 'Crew Installed', status: 'pending' },
      ];

      return tx.d2cOrder.create({
        data: {
          id: orderId,
          requestId: input.requestId,
          customerId: input.customerId ?? null,
          mobile: input.mobile,
          customerName: input.customerName,
          customerEmail: input.customerEmail || '',
          buyerGstin: input.buyerGstin || null,
          status: 'awaiting_payment',
          subtotalPaise: priced.subtotalPaise,
          setDiscountPaise: priced.setDiscountPaise,
          couponCode: priced.appliedCouponCode,
          couponDiscountPaise: priced.couponDiscountPaise,
          deliveryFeePaise: priced.deliveryFeePaise,
          taxablePaise: priced.gst.taxablePaise,
          gstPaise: priced.gst.totalGstPaise,
          totalPaise: priced.totalPaise,
          appliedSetsJson: priced.appliedSets as unknown as Prisma.InputJsonValue,
          addressSnapshotJson: input.address as unknown as Prisma.InputJsonValue,
          stateCode: buyerStateCode,
          installDate: input.installDate ?? null,
          installTime: input.installTime ?? null,
          trafficSource: input.trafficSource ?? null,
          utmCampaign: input.utmCampaign ?? null,
          cancelUntil,
          lines: {
            create: priced.lines.map((pl, idx) => ({
              position: idx,
              productId: lineSnapshots[idx].productId,
              slug: lineSnapshots[idx].slug,
              title: lineSnapshots[idx].title,
              hsnCode: lineSnapshots[idx].hsnCode,
              sizeCode: lineSnapshots[idx].sizeCode,
              sizeLabel: lineSnapshots[idx].sizeLabel,
              shadeCode: lineSnapshots[idx].shadeCode,
              shadeName: lineSnapshots[idx].shadeName,
              shadeHex: lineSnapshots[idx].shadeHex,
              isOwnFabric: lineSnapshots[idx].isOwnFabric,
              selectedOptionsJson: lineSnapshots[idx].selectedOptionsJson,
              mrpPaise: lineSnapshots[idx].mrpPaise,
              discountPct: lineSnapshots[idx].discountPct,
              qty: pl.qty,
              unitPaise: pl.unitPaise,
              linePaise: pl.linePaise,
              couponSharePaise: pl.couponSharePaise,
              setSharePaise: pl.setSharePaise,
              stagesJson: defaultStages as unknown as Prisma.InputJsonValue,
              currentStageIndex: 0,
              photoUrl: lineSnapshots[idx].photoUrl,
            })),
          },
        },
        include: { lines: true },
      });
    });

    return { ok: true as const, idempotent: false, order };
  } catch (err) {
    if (err instanceof Error && err.message === 'SLOT_FULL') {
      return {
        ok: false as const,
        status: 409,
        error: 'Selected delivery slot just filled up. Please pick another time window.',
      };
    }
    throw err;
  }
}

export async function createRazorpayPaymentOrder(orderId: string) {
  const order = await prisma.d2cOrder.findUnique({ where: { id: orderId } });
  if (!order) {
    return { ok: false as const, status: 404, error: 'Order not found.' };
  }
  if (order.status !== 'awaiting_payment') {
    return {
      ok: false as const,
      status: 400,
      error: `Order ${order.id} is already ${order.status}.`,
    };
  }

  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret) {
    if (process.env.NODE_ENV === 'production') {
      return { ok: false as const, status: 500, error: 'Payment gateway not configured.' };
    }
    const sandboxOrderId = `order_dev_${crypto.randomBytes(6).toString('hex')}`;
    const payment = await prisma.d2cPayment.create({
      data: {
        orderId: order.id,
        amountPaise: order.totalPaise,
        gateway: 'razorpay_sandbox',
        gatewayOrderId: sandboxOrderId,
        status: 'pending',
      },
    });
    return {
      ok: true as const,
      mode: 'sandbox' as const,
      keyId: 'rzp_test_sandbox',
      gatewayOrderId: sandboxOrderId,
      paymentId: payment.id,
      amountPaise: order.totalPaise,
      orderId: order.id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      mobile: order.mobile,
    };
  }

  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
  const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: order.totalPaise,
      currency: 'INR',
      receipt: order.id,
      notes: { orderId: order.id, mobile: order.mobile },
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!rpRes.ok) {
    const errText = await rpRes.text().catch(() => 'Razorpay API failure');
    return { ok: false as const, status: 502, error: errText };
  }

  const rpOrder = (await rpRes.json()) as { id: string; amount: number };
  const payment = await prisma.d2cPayment.create({
    data: {
      orderId: order.id,
      amountPaise: order.totalPaise,
      gateway: 'razorpay',
      gatewayOrderId: rpOrder.id,
      status: 'pending',
    },
  });

  return {
    ok: true as const,
    mode: 'live' as const,
    keyId,
    gatewayOrderId: rpOrder.id,
    paymentId: payment.id,
    amountPaise: rpOrder.amount,
    orderId: order.id,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    mobile: order.mobile,
  };
}

export async function settleRazorpayWebhook(params: {
  eventId: string;
  eventName: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  orderIdNote?: string;
  capturedPaise?: number;
  method?: string;
  errorDesc?: string;
}) {
  try {
    await prisma.d2cPaymentEvent.create({
      data: { eventId: params.eventId, kind: params.eventName },
    });
  } catch {
    return { ok: true as const, duplicate: true };
  }

  const payment = params.gatewayOrderId
    ? await prisma.d2cPayment.findFirst({
        where: { gatewayOrderId: params.gatewayOrderId },
        include: { order: true },
      })
    : params.orderIdNote
      ? await prisma.d2cPayment.findFirst({
          where: { orderId: params.orderIdNote },
          orderBy: { createdAt: 'desc' },
          include: { order: true },
        })
      : null;

  if (!payment) {
    return { ok: false as const, reason: 'Payment record not matched' };
  }

  if (params.eventName === 'payment.failed') {
    await prisma.d2cPayment.update({
      where: { id: payment.id },
      data: {
        status: 'failed',
        gatewayPaymentId: params.gatewayPaymentId ?? payment.gatewayPaymentId,
        error: params.errorDesc || 'Payment failed',
      },
    });
    return { ok: true as const, outcome: 'failed' };
  }

  if (params.eventName !== 'payment.captured') {
    return { ok: true as const, outcome: 'ignored' };
  }

  const capturedPaise = params.capturedPaise ?? payment.amountPaise;
  const expiryCutoff = new Date(payment.order.placedAt.getTime() + 48 * 60 * 60 * 1000);
  const settlement = evaluatePaymentSettlement({
    expectedPaise: payment.order.totalPaise,
    capturedPaise,
    orderStatus: payment.order.status === 'cancelled' ? 'expired' : 'placed',
    expiresAt: expiryCutoff,
  });

  if (settlement === 'late') {
    await prisma.$transaction(async (tx) => {
      await tx.d2cPayment.update({
        where: { id: payment.id },
        data: {
          status: 'late',
          gatewayPaymentId: params.gatewayPaymentId ?? payment.gatewayPaymentId,
          method: params.method ?? null,
        },
      });
      await tx.d2cOrder.update({
        where: { id: payment.orderId },
        data: { flag: 'late_payment' },
      });
      await tx.d2cRefund.create({
        data: {
          orderId: payment.orderId,
          gatewayPaymentId: params.gatewayPaymentId ?? null,
          amountPaise: capturedPaise,
          reason: 'Late payment captured after 48h window',
          status: 'pending',
        },
      });
    });
    return { ok: true as const, outcome: 'late' };
  }

  if (settlement === 'amount_mismatch') {
    await prisma.$transaction(async (tx) => {
      await tx.d2cPayment.update({
        where: { id: payment.id },
        data: {
          status: 'amount_mismatch',
          gatewayPaymentId: params.gatewayPaymentId ?? payment.gatewayPaymentId,
          method: params.method ?? null,
        },
      });
      await tx.d2cOrder.update({
        where: { id: payment.orderId },
        data: { flag: 'amount_mismatch', paidPaise: capturedPaise },
      });
    });
    return { ok: true as const, outcome: 'amount_mismatch' };
  }

  await prisma.$transaction(async (tx) => {
    await tx.d2cPayment.update({
      where: { id: payment.id },
      data: {
        status: 'paid',
        gatewayPaymentId: params.gatewayPaymentId ?? payment.gatewayPaymentId,
        method: params.method ?? null,
      },
    });
    await tx.d2cOrder.update({
      where: { id: payment.orderId },
      data: {
        status: 'confirmed',
        paidPaise: capturedPaise,
        paidAt: new Date(),
      },
    });
    await tx.d2cOrderLine.updateMany({
      where: { orderId: payment.orderId },
      data: { currentStageIndex: 1 },
    });
    await issueOrderDocumentTx(tx, 'receipt', payment.orderId);
    await syncOrderToErpJobTx(tx, payment.orderId);
  });

  const cleanMobile = payment.order.mobile.replace(/\D/g, '').slice(-10);
  await Promise.all([
    notifyOrderArrivalAndMaterialCheck(payment.orderId).catch(() => {}),
    sendD2cSms(cleanMobile, 'order_confirmed', {
      orderId: payment.orderId,
      amount: String(Math.round(capturedPaise / 100)),
    }),
    sendD2cEmail({
      to: payment.order.customerEmail,
      subject: `Order Confirmed · ${payment.orderId}`,
      text: `Thank you ${payment.order.customerName}. Your D'furn order ${payment.orderId} has entered studio planning.`,
    }),
  ]);

  return { ok: true as const, outcome: 'paid', orderId: payment.orderId };
}
