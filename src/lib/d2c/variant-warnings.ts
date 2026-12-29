export interface VariantWarningInput {
  variantKey: string;
  sizeCode: string;
  sellingPaise: number | null;
  discountPct?: number;
}

/**
 * Flags unusually high or low selling prices (>2.2x or <0.4x the product's median selling price)
 * or unusually steep discounts (>60%) so checkers notice typos without blocking intentional pricing.
 */
export function detectVariantOutlierWarnings(
  variants: VariantWarningInput[]
): Record<string, string> {
  const priced = variants
    .map((v) => v.sellingPaise)
    .filter((p): p is number => typeof p === 'number' && p > 0)
    .sort((a, b) => a - b);

  if (priced.length < 3) return {};

  const mid = Math.floor(priced.length / 2);
  const median =
    priced.length % 2 === 0 ? Math.round((priced[mid - 1] + priced[mid]) / 2) : priced[mid];

  if (median <= 0) return {};

  const out: Record<string, string> = {};
  for (const v of variants) {
    if (typeof v.sellingPaise === 'number' && v.sellingPaise > 0) {
      const ratio = v.sellingPaise / median;
      if (ratio >= 2.2) {
        out[v.variantKey] = `Price looks high (${ratio.toFixed(1)}x median). Check MRP & discount.`;
      } else if (ratio <= 0.4) {
        out[v.variantKey] = `Price looks low (${ratio.toFixed(2)}x median). Check MRP & discount.`;
      }
    }
    if (!out[v.variantKey] && (v.discountPct ?? 0) > 60) {
      out[v.variantKey] = `Discount is ${v.discountPct}% (>60%). Verify before approving.`;
    }
  }
  return out;
}

export function buildDeterministicCopyDraft(input: {
  name: string;
  categoryName: string;
  tagline?: string;
  shades?: Array<{ code: string; name: string }>;
  sizes?: Array<{ label: string; lMm?: number; bMm?: number; hMm?: number }>;
}): {
  seoTitle: string;
  seoDescription: string;
  intro: string;
  descriptionParagraphs: string[];
  highlights: string[];
  altTexts: Record<string, string>;
} {
  const cleanName = input.name.trim() || 'Custom Piece';
  const catName = input.categoryName.trim() || 'Furniture';
  const seoTitle = `${cleanName} | ${catName}`.slice(0, 50);

  const sizeSummary =
    input.sizes && input.sizes.length > 0
      ? input.sizes.map((s) => s.label).slice(0, 4).join(', ')
      : 'made-to-order sizing';

  const shadeCount = input.shades?.length ?? 0;
  const rawDesc = `${cleanName} crafted in our workshop with ${sizeSummary}${
    shadeCount > 0 ? ` and ${shadeCount} upholstery finish options` : ''
  }. Delivered and installed across Gujarat with multi-year structural warranty.`;
  const seoDescription =
    rawDesc.length >= 120 && rawDesc.length <= 160
      ? rawDesc
      : `${rawDesc} Made to order at D'furn Modular Systems with precision factory tolerances.`.slice(0, 158);

  const intro =
    input.tagline?.trim() ||
    `${cleanName} combines factory-precision construction with tailored finishes for everyday comfort.`;

  const firstSize = input.sizes?.[0];
  const dimsText =
    firstSize && firstSize.lMm && firstSize.bMm && firstSize.hMm
      ? `Standard dimensions start at L ${firstSize.lMm} × B ${firstSize.bMm} × H ${firstSize.hMm} mm.`
      : 'Custom dimensions built to fit your floor plan.';

  const descriptionParagraphs = [
    `${cleanName} is built in-house under D'furn quality inspection covering joinery, surface finishing, and final assembly. ${dimsText}`,
    `Choose from ${shadeCount > 0 ? `${shadeCount} studio-verified shades` : 'customizable studio finishes'} designed for durability and easy day-to-day maintenance.`,
  ];

  const highlights = [
    `Available in ${sizeSummary}`,
    shadeCount > 0 ? `${shadeCount} studio-curated finish shades` : 'Made-to-order workshop finish',
    'Precision factory construction & QC checked',
    'Direct workshop delivery & home installation',
  ];

  const altTexts: Record<string, string> = {};
  for (const s of input.shades || []) {
    altTexts[s.code.toLowerCase()] = `${cleanName} in ${s.name} finish`;
  }

  return {
    seoTitle,
    seoDescription,
    intro,
    descriptionParagraphs,
    highlights,
    altTexts,
  };
}
