/**
 * Pure D2C Pricing, GST Back-Calculation, Maker-Checker Verification,
 * Bundle Set Matching & Coupon Evaluation Engine.
 * All monetary amounts are integer paise. Zero em dashes.
 */

export interface GstSplit {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalGstPaise: number;
}

export function calculateGstSplit(
  grossInclusivePaise: number,
  sellerStateCode: string,
  buyerStateCode: string
): GstSplit {
  const gross = Math.max(0, Math.round(grossInclusivePaise));
  if (gross === 0) {
    return { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalGstPaise: 0 };
  }
  const taxablePaise = Math.round(gross / 1.18);
  const totalGstPaise = Math.max(0, gross - taxablePaise);
  const sameState =
    sellerStateCode.trim().padStart(2, '0') === buyerStateCode.trim().padStart(2, '0');

  if (sameState) {
    const cgstPaise = Math.floor(totalGstPaise / 2);
    const sgstPaise = totalGstPaise - cgstPaise;
    return { taxablePaise, cgstPaise, sgstPaise, igstPaise: 0, totalGstPaise };
  }

  return { taxablePaise, cgstPaise: 0, sgstPaise: 0, igstPaise: totalGstPaise, totalGstPaise };
}

export function computeSellingPaise(mrpPaise: number, discountPct: number): number {
  const safeMrp = Math.max(0, Math.round(mrpPaise));
  const safePct = Math.max(0, Math.min(90, Math.round(discountPct)));
  return Math.round((safeMrp * (100 - safePct)) / 100);
}

export interface VariantVerificationInput {
  mrpPaise: number | null | undefined;
  discountPct: number | null | undefined;
  typedById: string | null | undefined;
  checkedById: string | null | undefined;
  checkedMrpPaise: number | null | undefined;
  checkedDiscountPct: number | null | undefined;
}

export function isVariantPriceVerified(v: VariantVerificationInput): boolean {
  if (!v.mrpPaise || v.mrpPaise <= 0) return false;
  if (!v.typedById || !v.checkedById) return false;
  if (v.typedById === v.checkedById) return false;
  const pct = v.discountPct ?? 0;
  return v.checkedMrpPaise === v.mrpPaise && v.checkedDiscountPct === pct;
}

export interface OrderPricingLineInput {
  productId: string;
  slug: string;
  categorySlug?: string;
  title: string;
  hsnCode: string;
  sizeCode: string;
  shadeCode: string;
  qty: number;
  baseUnitPaise: number;
  bookTierSurchargePaise?: number;
  optionDeltasPaise?: number;
}

export interface ActiveSetDef {
  id: string;
  slug: string;
  name: string;
  discountType: 'percent' | 'flat';
  discountPct: number | null;
  discountOffPaise: number | null;
  pieces: Array<{
    productId?: string;
    slug: string;
    sizeCode?: string;
    qty: number;
  }>;
}

export interface CouponCandidate {
  code: string;
  discountType: 'percent' | 'flat';
  pct: number | null;
  offPaise: number | null;
  capPaise: number | null;
  minOrderPaise: number;
  fromDay: string | null;
  toDay: string | null;
  maxUses: number | null;
  usedCount: number;
  perMobile: number;
  mobileUsedCount: number;
  mobile: string | null;
  applicableCategorySlugs?: string[];
  applicableProductSlugs?: string[];
  active: boolean;
}

export interface OrderPricingInput {
  lines: OrderPricingLineInput[];
  activeSets?: ActiveSetDef[];
  coupon?: CouponCandidate | null;
  customerMobile?: string;
  todayIst: string; // YYYY-MM-DD
  deliveryFeePaise: number;
  freeShippingThresholdPaise: number;
  sellerStateCode: string;
  buyerStateCode: string;
}

export interface PricedOrderLine extends OrderPricingLineInput {
  unitPaise: number;
  grossLinePaise: number;
  setSharePaise: number;
  couponSharePaise: number;
  linePaise: number;
}

export interface AppliedSetMatch {
  id: string;
  slug: string;
  name: string;
  times: number;
  discountPaise: number;
}

export interface OrderPricingResult {
  lines: PricedOrderLine[];
  subtotalPaise: number;
  setDiscountPaise: number;
  couponDiscountPaise: number;
  appliedDiscountKind: 'set' | 'coupon' | 'none';
  appliedCouponCode: string | null;
  couponRejectionReason: string | null;
  appliedSets: AppliedSetMatch[];
  deliveryFeePaise: number;
  gst: GstSplit;
  totalPaise: number;
}

function isLineEligibleForCoupon(
  line: OrderPricingLineInput,
  c: CouponCandidate
): boolean {
  const cats = (c.applicableCategorySlugs ?? []).filter(Boolean);
  const prods = (c.applicableProductSlugs ?? []).filter(Boolean);
  if (cats.length === 0 && prods.length === 0) return true;
  if (prods.includes(line.slug)) return true;
  if (line.categorySlug && cats.includes(line.categorySlug)) return true;
  return false;
}

function validateCoupon(
  c: CouponCandidate,
  subtotalPaise: number,
  eligibleSubtotalPaise: number,
  customerMobile: string | undefined,
  todayIst: string
): { valid: boolean; discountPaise: number; reason: string | null } {
  if (!c.active) return { valid: false, discountPaise: 0, reason: 'This coupon is no longer active.' };
  if (c.fromDay && todayIst < c.fromDay) {
    return { valid: false, discountPaise: 0, reason: 'This coupon is not active yet.' };
  }
  if (c.toDay && todayIst > c.toDay) {
    return { valid: false, discountPaise: 0, reason: 'This coupon has expired.' };
  }
  if (c.mobile && (!customerMobile || c.mobile !== customerMobile)) {
    return { valid: false, discountPaise: 0, reason: 'This coupon is reserved for a specific mobile number.' };
  }
  if (c.maxUses !== null && c.usedCount >= c.maxUses) {
    return { valid: false, discountPaise: 0, reason: 'This coupon has reached its usage limit.' };
  }
  if (c.mobileUsedCount >= c.perMobile) {
    return { valid: false, discountPaise: 0, reason: 'You have already used this coupon the maximum times allowed.' };
  }
  if (eligibleSubtotalPaise <= 0) {
    return { valid: false, discountPaise: 0, reason: 'This coupon applies only to specific categories or products.' };
  }
  if (subtotalPaise < c.minOrderPaise) {
    const minInr = Math.ceil(c.minOrderPaise / 100).toLocaleString('en-IN');
    return { valid: false, discountPaise: 0, reason: `Minimum order of ₹${minInr} required for this coupon.` };
  }

  let discountPaise = 0;
  if (c.discountType === 'percent' && c.pct) {
    discountPaise = Math.round((eligibleSubtotalPaise * Math.max(0, Math.min(90, c.pct))) / 100);
    if (c.capPaise !== null && c.capPaise > 0) {
      discountPaise = Math.min(discountPaise, c.capPaise);
    }
  } else if (c.offPaise) {
    discountPaise = Math.min(eligibleSubtotalPaise, Math.max(0, c.offPaise));
  }

  return { valid: discountPaise > 0, discountPaise, reason: null };
}

function distributeShares(weights: number[], totalDiscount: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || totalDiscount <= 0) return weights.map(() => 0);
  const shares = weights.map((w) => Math.floor((totalDiscount * w) / sum));
  let remainder = totalDiscount - shares.reduce((a, b) => a + b, 0);
  for (let i = 0; i < shares.length && remainder > 0; i++) {
    if (weights[i] > 0) {
      shares[i] += 1;
      remainder -= 1;
    }
  }
  return shares;
}

export function computeOrderPricing(input: OrderPricingInput): OrderPricingResult {
  const pricedLines = input.lines.map((l) => {
    const qty = Math.max(1, Math.round(l.qty));
    const unitPaise = Math.max(
      0,
      Math.round(l.baseUnitPaise) +
        Math.round(l.bookTierSurchargePaise ?? 0) +
        Math.round(l.optionDeltasPaise ?? 0)
    );
    return {
      ...l,
      qty,
      unitPaise,
      grossLinePaise: unitPaise * qty,
    };
  });

  const subtotalPaise = pricedLines.reduce((acc, l) => acc + l.grossLinePaise, 0);

  // Match active bundle sets greedily (allows any shade of the matching product + sizeCode)
  const remainingQty = pricedLines.map((l) => l.qty);
  const appliedSets: AppliedSetMatch[] = [];
  let candidateSetDiscount = 0;

  for (const setDef of input.activeSets ?? []) {
    if (!setDef.pieces.length) continue;
    let times = Infinity;
    for (const p of setDef.pieces) {
      const matchedQty = pricedLines.reduce((acc, l, idx) => {
        const productMatches =
          (p.productId && l.productId === p.productId) || l.slug === p.slug;
        const sizeMatches = !p.sizeCode || l.sizeCode === p.sizeCode;
        return productMatches && sizeMatches ? acc + remainingQty[idx] : acc;
      }, 0);
      times = Math.min(times, Math.floor(matchedQty / Math.max(1, p.qty)));
    }
    if (!Number.isFinite(times) || times <= 0) continue;

    let setGross = 0;
    for (const p of setDef.pieces) {
      let need = p.qty * times;
      for (let i = 0; i < pricedLines.length && need > 0; i++) {
        const l = pricedLines[i];
        const productMatches =
          (p.productId && l.productId === p.productId) || l.slug === p.slug;
        const sizeMatches = !p.sizeCode || l.sizeCode === p.sizeCode;
        if (!productMatches || !sizeMatches || remainingQty[i] <= 0) continue;
        const take = Math.min(need, remainingQty[i]);
        remainingQty[i] -= take;
        need -= take;
        setGross += l.unitPaise * take;
      }
    }

    const disc =
      setDef.discountType === 'percent' && setDef.discountPct
        ? Math.round((setGross * Math.max(0, Math.min(90, setDef.discountPct))) / 100)
        : Math.min(setGross, (setDef.discountOffPaise ?? 0) * times);

    if (disc > 0) {
      candidateSetDiscount += disc;
      appliedSets.push({
        id: setDef.id,
        slug: setDef.slug,
        name: setDef.name,
        times,
        discountPaise: disc,
      });
    }
  }

  let candidateCouponDiscount = 0;
  let couponRejectionReason: string | null = null;
  const couponWeights = pricedLines.map((l) =>
    input.coupon && isLineEligibleForCoupon(l, input.coupon) ? l.grossLinePaise : 0
  );
  const eligibleCouponSubtotal = couponWeights.reduce((a, b) => a + b, 0);
  if (input.coupon) {
    const check = validateCoupon(
      input.coupon,
      subtotalPaise,
      eligibleCouponSubtotal,
      input.customerMobile,
      input.todayIst
    );
    if (check.valid) {
      candidateCouponDiscount = check.discountPaise;
    } else {
      couponRejectionReason = check.reason;
    }
  }

  // Non-stacking rule: bigger saving wins
  let setDiscountPaise = 0;
  let couponDiscountPaise = 0;
  let appliedDiscountKind: 'set' | 'coupon' | 'none' = 'none';
  let appliedCouponCode: string | null = null;
  let finalSets: AppliedSetMatch[] = [];

  if (candidateSetDiscount > 0 || candidateCouponDiscount > 0) {
    if (candidateSetDiscount >= candidateCouponDiscount) {
      setDiscountPaise = candidateSetDiscount;
      appliedDiscountKind = 'set';
      finalSets = appliedSets;
    } else {
      couponDiscountPaise = candidateCouponDiscount;
      appliedDiscountKind = 'coupon';
      appliedCouponCode = input.coupon?.code ?? null;
    }
  }

  const weights = pricedLines.map((l) => l.grossLinePaise);
  const setShares = distributeShares(weights, setDiscountPaise);
  const couponShares = distributeShares(couponWeights, couponDiscountPaise);

  const lines: PricedOrderLine[] = pricedLines.map((l, idx) => ({
    ...l,
    setSharePaise: setShares[idx],
    couponSharePaise: couponShares[idx],
    linePaise: Math.max(0, l.grossLinePaise - setShares[idx] - couponShares[idx]),
  }));

  const postDiscountSubtotal = Math.max(0, subtotalPaise - setDiscountPaise - couponDiscountPaise);
  const deliveryFeePaise =
    postDiscountSubtotal >= input.freeShippingThresholdPaise || postDiscountSubtotal === 0
      ? 0
      : Math.max(0, Math.round(input.deliveryFeePaise));

  const totalPaise = postDiscountSubtotal + deliveryFeePaise;
  const gst = calculateGstSplit(totalPaise, input.sellerStateCode, input.buyerStateCode);

  return {
    lines,
    subtotalPaise,
    setDiscountPaise,
    couponDiscountPaise,
    appliedDiscountKind,
    appliedCouponCode,
    couponRejectionReason,
    appliedSets: finalSets,
    deliveryFeePaise,
    gst,
    totalPaise,
  };
}
