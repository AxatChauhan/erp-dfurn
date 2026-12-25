import { isVariantPriceVerified } from './pricing-engine';

export type ReadinessCheckId = 'shades' | 'variants' | 'main' | 'text' | 'alt' | 'sizes';
export type ProductReadinessState = 'off' | 'needs-assets' | 'live' | 'paused' | 'needs-attention';

export interface ReadinessCheck {
  id: ReadinessCheckId;
  label: string;
  ok: boolean;
  why: string;
}

export interface ProductSizeSpec {
  code: string;
  label: string;
  lMm: number;
  bMm: number;
  hMm: number;
  fabricMeters?: number;
  note?: string;
}

export interface ReadinessProductInput {
  slug: string;
  isPaused: boolean;
  everLive: boolean;
  offeredShadeCodes: string[];
  ownFabricSend: boolean;
  ownFabricCollect: boolean;
  mainVariantKey: string | null;
  intro: string;
  descriptionParagraphs: string[];
  highlights: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  altTextsJson: unknown;
  sizesJson: unknown;
  specsValuesJson: unknown;
  hiddenSpecs: string[];
  extraSpecsJson: unknown;
  faqsJson: unknown;
}

export interface ReadinessVariantInput {
  variantKey: string;
  sizeCode: string;
  shadeCode: string | null;
  isOwnFabric: boolean;
  mrpPaise: number | null;
  discountPct: number;
  typedById: string | null;
  checkedById: string | null;
  checkedMrpPaise: number | null;
  checkedDiscountPct: number | null;
  cutoutImageUrl: string | null;
  isActive: boolean;
}

export interface ReadinessShadeInput {
  code: string;
  name: string;
  isHidden: boolean;
}

export interface ReadinessCategoryInput {
  masterSpecsJson: unknown;
}

export interface ProductReadinessReport {
  checks: ReadinessCheck[];
  state: ProductReadinessState;
  activeSizeCodes: string[];
}

const BRACKET_PLACEHOLDER = /\[[^\]]+\]/;

export function parseSizesJson(raw: unknown): ProductSizeSpec[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      code: String(item.code ?? '').trim(),
      label: String(item.label ?? item.code ?? '').trim(),
      lMm: Number(item.lMm ?? 0),
      bMm: Number(item.bMm ?? 0),
      hMm: Number(item.hMm ?? 0),
      fabricMeters: item.fabricMeters != null ? Number(item.fabricMeters) : undefined,
      note: item.note ? String(item.note) : undefined,
    }))
    .filter((s) => s.code.length > 0);
}

export function formatDimensionsLbh(lMm: number, bMm: number, hMm: number): string {
  return `L ${Math.round(lMm)} × B ${Math.round(bMm)} × H ${Math.round(hMm)} mm`;
}

export function evaluateProductReadiness(
  product: ReadinessProductInput,
  variants: ReadinessVariantInput[],
  shades: ReadinessShadeInput[],
  category?: ReadinessCategoryInput | null
): ProductReadinessReport {
  const shadeMap = new Map(shades.map((s) => [s.code, s]));
  const visibleOfferedShades = product.offeredShadeCodes
    .map((code) => shadeMap.get(code))
    .filter((s): s is ReadinessShadeInput => Boolean(s && !s.isHidden));

  // 1. Shades check
  let shadesCheck: ReadinessCheck;
  if (visibleOfferedShades.length === 0 && !product.ownFabricSend && !product.ownFabricCollect) {
    shadesCheck = {
      id: 'shades',
      label: 'Offered Shades',
      ok: false,
      why: 'Select at least one visible shade or enable Own Fabric.',
    };
  } else {
    const seenNames = new Set<string>();
    let duplicateName: string | null = null;
    for (const s of visibleOfferedShades) {
      if (seenNames.has(s.name.trim().toLowerCase())) {
        duplicateName = s.name;
        break;
      }
      seenNames.add(s.name.trim().toLowerCase());
    }
    shadesCheck = duplicateName
      ? {
          id: 'shades',
          label: 'Offered Shades',
          ok: false,
          why: `Two offered shades share the name ${duplicateName}.`,
        }
      : {
          id: 'shades',
          label: 'Offered Shades',
          ok: true,
          why: `${visibleOfferedShades.length} visible shade${visibleOfferedShades.length === 1 ? '' : 's'} offered.`,
        };
  }

  // 2. Variants & verified pricing check
  const sizes = parseSizesJson(product.sizesJson);
  const verifiedBySize = new Map<string, ReadinessVariantInput[]>();
  for (const s of sizes) {
    verifiedBySize.set(s.code, []);
  }
  for (const v of variants) {
    if (!v.isActive) continue;
    if (!v.isOwnFabric && v.shadeCode && !visibleOfferedShades.some((s) => s.code === v.shadeCode)) {
      continue;
    }
    if (isVariantPriceVerified(v)) {
      const list = verifiedBySize.get(v.sizeCode) ?? [];
      list.push(v);
      verifiedBySize.set(v.sizeCode, list);
    }
  }

  const activeSizeCodes = sizes
    .filter((s) => (verifiedBySize.get(s.code)?.length ?? 0) > 0)
    .map((s) => s.code);
  const emptySizes = sizes.filter((s) => (verifiedBySize.get(s.code)?.length ?? 0) === 0);

  let variantsCheck: ReadinessCheck;
  if (sizes.length === 0) {
    variantsCheck = {
      id: 'variants',
      label: 'Variants & Pricing',
      ok: false,
      why: 'Add at least one size before pricing variants.',
    };
  } else if (activeSizeCodes.length === 0) {
    variantsCheck = {
      id: 'variants',
      label: 'Variants & Pricing',
      ok: false,
      why: 'No size has a maker-checker verified variant price yet.',
    };
  } else if (emptySizes.length > 0 && !product.everLive) {
    variantsCheck = {
      id: 'variants',
      label: 'Variants & Pricing',
      ok: false,
      why: `${emptySizes[0].label}: no variant has a verified price yet.`,
    };
  } else {
    variantsCheck = {
      id: 'variants',
      label: 'Variants & Pricing',
      ok: true,
      why:
        emptySizes.length > 0
          ? `${emptySizes.map((s) => s.label).join(', ')} hidden until priced.`
          : 'Every size has verified pricing on sale.',
    };
  }

  // 3. Main photo check
  let mainCheck: ReadinessCheck;
  const mainVariant = variants.find((v) => v.variantKey === product.mainVariantKey && v.isActive);
  if (!product.mainVariantKey) {
    mainCheck = { id: 'main', label: 'Main Photo', ok: false, why: 'Pick a main variant photo.' };
  } else if (!mainVariant || !mainVariant.cutoutImageUrl) {
    mainCheck = {
      id: 'main',
      label: 'Main Photo',
      ok: false,
      why: 'The main variant needs an uploaded product image.',
    };
  } else if (!isVariantPriceVerified(mainVariant)) {
    mainCheck = {
      id: 'main',
      label: 'Main Photo',
      ok: false,
      why: 'The main photo variant must have a verified price.',
    };
  } else {
    mainCheck = { id: 'main', label: 'Main Photo', ok: true, why: 'Main photo and price verified.' };
  }

  // 4. Text & SEO check
  const seoTitle = (product.seoTitle ?? '').trim();
  const seoDescription = (product.seoDescription ?? '').trim();
  const specsObj =
    product.specsValuesJson && typeof product.specsValuesJson === 'object'
      ? (product.specsValuesJson as Record<string, string>)
      : {};
  const masterParams = Array.isArray(category?.masterSpecsJson)
    ? (category?.masterSpecsJson as Array<{ name: string; kind: string; value?: string }>)
    : [];
  const extraSpecs = Array.isArray(product.extraSpecsJson)
    ? (product.extraSpecsJson as Array<{ name: string; kind: string; value?: string }>)
    : [];
  const faqs = Array.isArray(product.faqsJson)
    ? (product.faqsJson as Array<{ q: string; a: string }>)
    : [];

  let textIssue: string | null = null;
  if (!seoTitle) textIssue = 'Write the SEO title.';
  else if (seoTitle.length > 50) textIssue = `SEO title is ${seoTitle.length} chars; keep it <= 50.`;
  else if (seoDescription.length < 120 || seoDescription.length > 160) {
    textIssue = `SEO description is ${seoDescription.length} chars; keep it between 120 and 160.`;
  } else if (!product.intro.trim()) textIssue = 'Write the product intro.';
  else if (!product.descriptionParagraphs.some((p) => p.trim())) textIssue = 'Write the product description.';
  else if (product.highlights.length < 3 || product.highlights.length > 5) {
    textIssue = 'Provide 3 to 5 bullet highlights.';
  } else {
    for (const p of masterParams) {
      if (p.kind !== 'fixed' || product.hiddenSpecs.includes(p.name)) continue;
      const val = (specsObj[p.name] ?? p.value ?? '').trim();
      if (!val) {
        textIssue = `Fill in ${p.name} in Specifications.`;
        break;
      }
      if (BRACKET_PLACEHOLDER.test(val)) {
        textIssue = `Replace placeholder in ${p.name}.`;
        break;
      }
    }
    if (!textIssue) {
      for (const ex of extraSpecs) {
        if (ex.kind !== 'fixed') continue;
        const val = (ex.value ?? '').trim();
        if (!val || BRACKET_PLACEHOLDER.test(val)) {
          textIssue = `Complete specification ${ex.name}.`;
          break;
        }
      }
    }
    if (!textIssue) {
      const allCopy = [
        seoTitle,
        seoDescription,
        product.intro,
        ...product.descriptionParagraphs,
        ...product.highlights,
        ...faqs.flatMap((f) => [f.q, f.a]),
      ];
      for (const line of allCopy) {
        if (BRACKET_PLACEHOLDER.test(line)) {
          textIssue = 'Replace remaining [bracket] placeholder in copy.';
          break;
        }
      }
    }
  }

  const textCheck: ReadinessCheck = textIssue
    ? { id: 'text', label: 'Copy & SEO', ok: false, why: textIssue }
    : { id: 'text', label: 'Copy & SEO', ok: true, why: 'Website text and SEO limits complete.' };

  // 5. Alt text check
  const altMap =
    product.altTextsJson && typeof product.altTextsJson === 'object'
      ? (product.altTextsJson as Record<string, string>)
      : {};
  let missingAltShade: ReadinessShadeInput | undefined;
  for (const s of visibleOfferedShades) {
    if (!altMap[s.code.toLowerCase()]?.trim()) {
      missingAltShade = s;
      break;
    }
  }
  const altCheck: ReadinessCheck = missingAltShade
    ? {
        id: 'alt',
        label: 'Shade Alt Text',
        ok: false,
        why: `Write alt text for ${missingAltShade.name} (${missingAltShade.code}).`,
      }
    : { id: 'alt', label: 'Shade Alt Text', ok: true, why: 'Every offered shade has alt text.' };

  // 6. Sizes & L B H mm dimensions check
  const badSize = sizes.find((s) => !(s.lMm > 0 && s.bMm > 0 && s.hMm > 0));
  const sizesCheck: ReadinessCheck =
    sizes.length === 0
      ? { id: 'sizes', label: 'Dimensions (L B H)', ok: false, why: 'Add at least one size with L × B × H mm.' }
      : badSize
        ? {
            id: 'sizes',
            label: 'Dimensions (L B H)',
            ok: false,
            why: `Enter L, B, and H mm dimensions for ${badSize.label}.`,
          }
        : { id: 'sizes', label: 'Dimensions (L B H)', ok: true, why: 'All size dimensions set in L B H mm.' };

  const checks = [shadesCheck, variantsCheck, mainCheck, textCheck, altCheck, sizesCheck];
  const allOk = checks.every((c) => c.ok);

  let state: ProductReadinessState;
  if (product.isPaused) state = 'paused';
  else if (allOk) state = 'live';
  else if (product.everLive) state = 'needs-attention';
  else state = 'needs-assets';

  return { checks, state, activeSizeCodes };
}
