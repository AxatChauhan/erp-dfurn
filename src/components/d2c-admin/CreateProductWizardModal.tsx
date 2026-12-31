'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ImagePlus,
  Layers,
  PackagePlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import MilestoneWizardShell, { type WizardStepDef } from '@/components/ui/MilestoneWizardShell';
import { BlockingSaveOverlay, PillToggle, formatRupeesFromPaise } from './AdminUIPrimitives';
import {
  computeSellingInr,
  resolveCategoryMetaDefaults,
  type FabricBookLight,
  type SizeTemplatePreset,
} from '@/lib/d2c/product-defaults';
import { buildDeterministicCopyDraft } from '@/lib/d2c/variant-warnings';
import { normalizeMasterSpecParam } from '@/lib/d2c/spec-helpers';
import { D2cStageInfoButton, FieldColorBadge, type GuideStageIndex } from './D2cStorefrontPlacementGuide';

export interface WizardCategoryOption {
  id: string;
  slug: string;
  name: string;
  spaceName: string;
  hsnCode?: string;
  masterSpecsJson?: unknown;
}

export interface WizardMasterProductOption {
  id: string;
  code: string;
  name: string;
  baseSellingRate?: number | null;
  nakedDimensions?: { l?: number; b?: number; w?: number; h?: number } | null;
}

interface WizardSizeEntry {
  code: string;
  label: string;
  lMm: number;
  bMm: number;
  hMm: number;
  fabricMeters: number;
  mrpInr: string;
  discountPct: string;
  isCustom?: boolean;
}

const STEPS: WizardStepDef[] = [
  { id: 'basics', label: '1. Basics', title: 'Basics' },
  { id: 'sizes', label: '2. Sizes', title: 'Sizes' },
  { id: 'finishes', label: '3. Books', title: 'Fabric Books' },
  { id: 'priceMedia', label: '4. Pricing & Photos', title: 'Price & Photos' },
  { id: 'launch', label: '5. Launch', title: 'Specs & Launch' },
];

export default function CreateProductWizardModal({
  categories,
  masterProducts,
  books = [],
  defaultCategoryId,
  isSuperAdmin = false,
  onCreated,
  onClose,
}: {
  categories: WizardCategoryOption[];
  masterProducts: WizardMasterProductOption[];
  books?: FabricBookLight[];
  defaultCategoryId?: string;
  isSuperAdmin?: boolean;
  onCreated: (createdProduct: any) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savingLabel, setSavingLabel] = useState('Creating D2C product...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const initialCat = categories.find((c) => c.id === defaultCategoryId) ?? categories[0];

  // Step 1: Basics (genuine per-product fields kept clean)
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(initialCat?.id || '');
  const [masterProductId, setMasterProductId] = useState('');
  const [tagline, setTagline] = useState('');
  const [hsnCode, setHsnCode] = useState(initialCat?.hsnCode || '9401');
  const [leadTimeText, setLeadTimeText] = useState('14 to 18 Business Days');
  const [warrantyText, setWarrantyText] = useState('5-Year Structural Warranty');
  const [kind, setKind] = useState('sofa');
  const [materialFamily, setMaterialFamily] = useState('Boucle');
  const [isBestseller, setIsBestseller] = useState<'yes' | 'no'>('no');

  // Step 2: Sizes (L x B x H mm)
  const [sizeTemplates, setSizeTemplates] = useState<SizeTemplatePreset[]>([]);
  const [sizes, setSizes] = useState<WizardSizeEntry[]>([]);
  const [activeSizeIdx, setActiveSizeIdx] = useState(0);
  const [customSizeName, setCustomSizeName] = useState('');

  // Step 3: Fabric Books & Shades
  const [activeBookCode, setActiveBookCode] = useState<string>(books[0]?.code || 'ALL');
  const [shadeSearch, setShadeSearch] = useState('');
  const [offeredShadeCodes, setOfferedShadeCodes] = useState<string[]>([]);
  const [ownFabricSend, setOwnFabricSend] = useState<'yes' | 'no'>('yes');
  const [ownFabricCollect, setOwnFabricCollect] = useState<'yes' | 'no'>('yes');
  const [allowExtended, setAllowExtended] = useState<'yes' | 'no'>('yes');

  // Step 4: Pricing & Photos (autoVerify follows SUPER_ADMIN status cleanly)
  const [cutoutFile, setCutoutFile] = useState<File | null>(null);
  const [cutoutPreview, setCutoutPreview] = useState<string | null>(null);
  const [extraShadeCutouts, setExtraShadeCutouts] = useState<Record<string, File>>({});
  const [roomFiles, setRoomFiles] = useState<File[]>([]);
  const [roomPreviews, setRoomPreviews] = useState<string[]>([]);

  // Step 5: Specs, Website Text & SEO, Custom Options & FAQs
  const [reviewSub, setReviewSub] = useState<'specs' | 'copy' | 'options'>('specs');
  const [specsValues, setSpecsValues] = useState<Record<string, string>>({});
  const [extraSpecs, setExtraSpecs] = useState<Array<{ name: string; kind: 'fixed'; value: string }>>([]);
  const [extraOptions, setExtraOptions] = useState<any[]>([]);
  const [faqs, setFaqs] = useState<Array<{ q: string; a: string }>>([]);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [intro, setIntro] = useState('');
  const [paragraphsText, setParagraphsText] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [altTexts, setAltTexts] = useState<Record<string, string>>({});

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? categories[0],
    [categories, categoryId]
  );

  // Update ONLY structural category metadata (tax HSN, size templates, non-placeholder category specs).
  // Never overwrite product name, tagline, SEO copy, or shades with canned category prose.
  useEffect(() => {
    if (!selectedCategory) return;
    const mp = masterProducts.find((m) => m.id === masterProductId) ?? null;
    const meta = resolveCategoryMetaDefaults({
      categorySlug: selectedCategory.slug,
      categoryName: selectedCategory.name,
      hsnCode: selectedCategory.hsnCode,
      masterSpecsJson: selectedCategory.masterSpecsJson,
    });

    setKind(meta.kind);
    setMaterialFamily(meta.materialFamily);
    setHsnCode(meta.hsnCode);
    setLeadTimeText(meta.leadTimeText);
    setWarrantyText(meta.warrantyText);
    setOwnFabricSend(meta.ownFabricDefault ? 'yes' : 'no');
    setOwnFabricCollect(meta.ownFabricDefault ? 'yes' : 'no');
    setAllowExtended(meta.allowExtendedFabricBooks ? 'yes' : 'no');
    setSizeTemplates(meta.sizeTemplates);

    const baseTemplate = meta.sizeTemplates[0] ?? {
      code: 'std',
      label: 'Standard',
      lMm: 1800,
      bMm: 900,
      hMm: 750,
      fabricMeters: 6,
    };

    const mpMrp =
      mp?.baseSellingRate && Number(mp.baseSellingRate) > 0
        ? String(Math.round((Number(mp.baseSellingRate) / 0.85) / 100) * 100)
        : '';
    const nd = mp?.nakedDimensions;
    const initialSize: WizardSizeEntry = {
      code: baseTemplate.code,
      label: baseTemplate.label,
      lMm: Number(nd?.l) > 0 ? Math.round(Number(nd?.l)) : baseTemplate.lMm,
      bMm: Number(nd?.b ?? nd?.w) > 0 ? Math.round(Number(nd?.b ?? nd?.w)) : baseTemplate.bMm,
      hMm: Number(nd?.h) > 0 ? Math.round(Number(nd?.h)) : baseTemplate.hMm,
      fabricMeters: baseTemplate.fabricMeters,
      mrpInr: mpMrp,
      discountPct: '15',
    };

    setSizes((prev) => (prev.length === 0 || masterProductId ? [initialSize] : prev));
    setActiveSizeIdx(0);
    setSpecsValues((prev) => ({ ...meta.inheritedFixedSpecs, ...prev }));
    if (mp && !name.trim()) {
      setName(mp.name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, masterProductId]);

  const shadeLookup = useMemo(() => {
    const map = new Map<string, { code: string; name: string; hex: string; bookName: string }>();
    for (const b of books) {
      for (const s of b.shades || []) {
        if (!s.isHidden) map.set(s.code, { ...s, bookName: b.name });
      }
    }
    return map;
  }, [books]);

  useEffect(() => {
    return () => {
      if (cutoutPreview) URL.revokeObjectURL(cutoutPreview);
      roomPreviews.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [cutoutPreview, roomPreviews]);

  const visibleBookShades = useMemo(() => {
    const q = shadeSearch.trim().toLowerCase();
    const list =
      activeBookCode === 'ALL'
        ? books.flatMap((b) => (b.shades || []).map((s) => ({ ...s, bookName: b.name, bookCode: b.code })))
        : (books.find((b) => b.code === activeBookCode)?.shades || []).map((s) => ({
            ...s,
            bookName: books.find((b) => b.code === activeBookCode)?.name || '',
            bookCode: activeBookCode,
          }));
    return list
      .filter((s) => !s.isHidden && (!q || `${s.name} ${s.code} ${s.bookName}`.toLowerCase().includes(q)))
      .slice(0, 18);
  }, [books, activeBookCode, shadeSearch]);

  const pickedNamesLower = useMemo(() => {
    const m = new Map<string, string>();
    for (const code of offeredShadeCodes) {
      const sh = shadeLookup.get(code);
      if (sh) m.set(sh.name.trim().toLowerCase(), code);
    }
    return m;
  }, [offeredShadeCodes, shadeLookup]);

  const toggleShade = (code: string, shadeName: string) => {
    if (offeredShadeCodes.includes(code)) {
      setOfferedShadeCodes((prev) => prev.filter((c) => c !== code));
      return;
    }
    const existingOwner = pickedNamesLower.get(shadeName.trim().toLowerCase());
    if (existingOwner && existingOwner !== code) {
      toast.error(`Shade name "${shadeName}" is already selected under ${existingOwner}.`);
      return;
    }
    setOfferedShadeCodes((prev) => [...prev, code]);
    setAltTexts((prev) => {
      const key = code.toLowerCase();
      if (prev[key]) return prev;
      return {
        ...prev,
        [key]: `${name.trim() || 'Product'} in ${shadeName}`,
      };
    });
  };

  const makeCustomSizeCode = (labelText: string, existing: WizardSizeEntry[], ignoreIdx?: number) => {
    const base =
      labelText
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 24) || 'custom';
    const taken = new Set(existing.filter((_, i) => i !== ignoreIdx).map((s) => s.code));
    if (!taken.has(base)) return base;
    let n = 2;
    while (taken.has(`${base}-${n}`)) n += 1;
    return `${base}-${n}`;
  };

  const handleAddCustomSize = () => {
    const base = sizes[activeSizeIdx] ?? sizes[0];
    setSizes((prev) => {
      const label = customSizeName.trim() || `Custom ${prev.length + 1}`;
      const code = makeCustomSizeCode(label, prev);
      const custom: WizardSizeEntry = {
        code,
        label,
        lMm: base?.lMm || 1800,
        bMm: base?.bMm || 900,
        hMm: base?.hMm || 750,
        fabricMeters: base?.fabricMeters || 7,
        mrpInr: '',
        discountPct: prev[0]?.discountPct || '15',
        isCustom: true,
      };
      const updated = [...prev, custom];
      setActiveSizeIdx(updated.length - 1);
      return updated;
    });
    setCustomSizeName('');
  };

  const toggleSizeTemplate = (preset: SizeTemplatePreset) => {
    const existsIdx = sizes.findIndex((s) => s.code === preset.code);
    if (existsIdx >= 0) {
      if (sizes.length === 1) return;
      setSizes((prev) => prev.filter((s) => s.code !== preset.code));
      setActiveSizeIdx(0);
    } else {
      setSizes((prev) => {
        const next: WizardSizeEntry[] = [
          ...prev,
          {
            ...preset,
            mrpInr: '',
            discountPct: prev[0]?.discountPct || '15',
          },
        ];
        setActiveSizeIdx(next.length - 1);
        return next;
      });
    }
  };

  const activeSize = sizes[activeSizeIdx] ?? sizes[0];

  const handleCutoutPick = (file: File | undefined) => {
    if (!file) return;
    if (cutoutPreview) URL.revokeObjectURL(cutoutPreview);
    setCutoutFile(file);
    setCutoutPreview(URL.createObjectURL(file));
  };

  const handleRoomPick = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const picked = Array.from(files).slice(0, 4);
    roomPreviews.forEach((u) => URL.revokeObjectURL(u));
    setRoomFiles(picked);
    setRoomPreviews(picked.map((f) => URL.createObjectURL(f)));
  };

  const masterSpecRows = useMemo(
    () =>
      (Array.isArray(selectedCategory?.masterSpecsJson) ? selectedCategory.masterSpecsJson : [])
        .map(normalizeMasterSpecParam)
        .filter((m): m is NonNullable<ReturnType<typeof normalizeMasterSpecParam>> => Boolean(m && m.kind === 'fixed')),
    [selectedCategory]
  );

  // Explicit helper ONLY triggered when operator presses button
  const handleManualDraftAssist = () => {
    const selectedShades = offeredShadeCodes
      .map((c) => shadeLookup.get(c))
      .filter((s): s is { code: string; name: string; hex: string; bookName: string } => Boolean(s));

    const draft = buildDeterministicCopyDraft({
      name: name.trim() || selectedCategory?.name || 'Custom Piece',
      categoryName: selectedCategory?.name || 'Furniture',
      tagline: tagline.trim(),
      shades: selectedShades,
      sizes,
    });

    if (!seoTitle.trim()) setSeoTitle(draft.seoTitle);
    if (!seoDescription.trim()) setSeoDescription(draft.seoDescription);
    if (!intro.trim()) setIntro(draft.intro);
    if (!paragraphsText.trim()) setParagraphsText((draft.descriptionParagraphs || []).join('\n\n'));
    if (!highlightsText.trim()) setHighlightsText((draft.highlights || []).join('\n'));
    setAltTexts((prev) => ({ ...(draft.altTexts || {}), ...prev }));
    toast.success('Suggested empty text fields. Review and customize them before saving.');
  };

  const validateStep = (targetStep: number): boolean => {
    setErrorMsg(null);
    if (targetStep === 0) {
      if (!name.trim() || !categoryId) {
        setErrorMsg('Enter this product name and choose a category.');
        return false;
      }
      if (!tagline.trim()) {
        setErrorMsg('Enter a unique tagline describing this specific product.');
        return false;
      }
    }
    if (targetStep === 1) {
      if (sizes.length === 0 || sizes.some((s) => !s.label.trim() || !(s.lMm > 0 && s.bMm > 0 && s.hMm > 0))) {
        setErrorMsg('Every size requires a name label and valid L, B, and H mm dimensions.');
        return false;
      }
    }
    if (targetStep === 2 && offeredShadeCodes.length === 0 && ownFabricSend === 'no' && ownFabricCollect === 'no') {
      setErrorMsg('Pick at least one Fabric Book shade or enable Own Fabric.');
      return false;
    }
    if (targetStep === 3) {
      const missingPrice = sizes.find((s) => !(Number(s.mrpInr) > 0));
      if (missingPrice) {
        setErrorMsg(`Enter MRP (INR) for ${missingPrice.label}.`);
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(0) || !validateStep(1) || !validateStep(2) || !validateStep(3)) return;

    // Warn inline if placeholder spec remains
    const missingSpec = masterSpecRows.find((ms) => {
      const v = (specsValues[ms.name] ?? ms.value ?? '').trim();
      return !v || /\[[^\]]+\]/.test(v);
    });
    if (missingSpec) {
      setReviewSub('specs');
      setErrorMsg(`Please fill specification "${missingSpec.name}" for this product.`);
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    setSavingLabel('Creating product & variants...');

    try {
      const sizePricing = sizes.map((sz) => ({
        sizeCode: sz.code,
        mrpInr: Number(sz.mrpInr),
        discountPct: Number(sz.discountPct || 0),
      }));

      const highlights = highlightsText
        .split('\n')
        .map((h) => h.trim())
        .filter(Boolean)
        .slice(0, 5);

      const descriptionParagraphs = paragraphsText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

      const res = await fetch('/api/d2c-admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          tagline: tagline.trim(),
          categoryId,
          masterProductId: masterProductId || null,
          kind,
          materialFamily,
          hsnCode: hsnCode.trim(),
          leadTimeText: leadTimeText.trim(),
          warrantyText: warrantyText.trim(),
          isBestseller: isBestseller === 'yes',
          allowExtendedFabricBooks: allowExtended === 'yes',
          ownFabricSend: ownFabricSend === 'yes',
          ownFabricCollect: ownFabricCollect === 'yes',
          sizes: sizes.map(({ code, label, lMm, bMm, hMm, fabricMeters }) => ({
            code,
            label,
            lMm,
            bMm,
            hMm,
            fabricMeters,
          })),
          offeredShadeCodes,
          specsValuesJson: specsValues,
          extraSpecsJson: extraSpecs.filter((s) => s.name.trim() && s.value.trim()),
          extraOptionsJson: extraOptions,
          faqsJson: faqs.filter((f) => f.q.trim() && f.a.trim()),
          sizePricing,
          autoVerify: isSuperAdmin,
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          intro: intro.trim(),
          descriptionParagraphs,
          highlights,
          altTextsJson: altTexts,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not create product.');
        return;
      }

      const createdSlug = data.product.slug;
      let uploadedMainUrl: string | null = null;

      if (cutoutFile && data.starterVariantKey) {
        setSavingLabel('Uploading main product cutout photo...');
        const fd = new FormData();
        fd.append('target', 'variant');
        fd.append('variantKey', data.starterVariantKey);
        fd.append('file', cutoutFile);
        const upRes = await fetch(`/api/d2c-admin/products/${encodeURIComponent(createdSlug)}/media`, {
          method: 'POST',
          body: fd,
        });
        const upJson = await upRes.json().catch(() => null);
        if (upRes.ok && upJson?.url) {
          uploadedMainUrl = upJson.url;
        }
      }

      const extraEntries = Object.entries(extraShadeCutouts);
      if (extraEntries.length > 0) {
        setSavingLabel(`Uploading ${extraEntries.length} shade cutout photo(s)...`);
        for (const [shadeCode, file] of extraEntries) {
          for (const sz of sizes) {
            const fd = new FormData();
            fd.append('target', 'variant');
            fd.append('variantKey', `${sz.code}:${shadeCode}`);
            fd.append('file', file);
            await fetch(`/api/d2c-admin/products/${encodeURIComponent(createdSlug)}/media`, {
              method: 'POST',
              body: fd,
            });
          }
        }
      }

      if (roomFiles.length > 0) {
        setSavingLabel(`Uploading ${roomFiles.length} room photo(s)...`);
        for (const rf of roomFiles) {
          const fd = new FormData();
          fd.append('target', 'lifestyle');
          fd.append('kind', 'room');
          fd.append('altText', `${name.trim()} styled in room`);
          fd.append('file', rf);
          const mRes = await fetch(`/api/d2c-admin/products/${encodeURIComponent(createdSlug)}/media`, {
            method: 'POST',
            body: fd,
          });
          const mJson = await mRes.json().catch(() => null);
          if (mRes.ok && mJson?.asset?.id && isSuperAdmin) {
            await fetch(`/api/d2c-admin/products/${encodeURIComponent(createdSlug)}/media`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ mediaId: mJson.asset.id, approve: true }),
            });
          }
        }
      }

      const finalRowRes = await fetch(`/api/d2c-admin/products/${encodeURIComponent(createdSlug)}`).catch(() => null);
      const finalPayload = finalRowRes?.ok ? await finalRowRes.json().catch(() => null) : null;
      const finalProduct = finalPayload?.product || data.product;
      const finalReadiness = finalPayload?.readiness || data.readiness;

      toast.success(
        finalReadiness?.state === 'live'
          ? `Created & published ${finalProduct.name} live!`
          : `Created ${finalProduct.name} (${finalProduct.variants?.length || 0} variants).`
      );

      onCreated({
        id: finalProduct.id,
        slug: finalProduct.slug,
        name: finalProduct.name,
        tagline: finalProduct.tagline,
        categorySlug: finalProduct.category?.slug || selectedCategory?.slug || '',
        categoryName: finalProduct.category?.name || selectedCategory?.name || '',
        isPaused: Boolean(finalProduct.isPaused),
        isBestseller: Boolean(finalProduct.isBestseller),
        readinessState: finalReadiness?.state || 'needs-assets',
        variantCount: finalProduct.variants?.length || 0,
        mediaCount: finalProduct.media?.length || roomFiles.length,
        startingPaise: sizes[0]?.mrpInr
          ? computeSellingInr(Number(sizes[0].mrpInr), Number(sizes[0].discountPct || 0)) * 100
          : null,
        mainImage: uploadedMainUrl || finalProduct.variants?.[0]?.cutoutImageUrl || null,
      });
    } catch {
      setErrorMsg('Network error while creating product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BlockingSaveOverlay active={saving} label={savingLabel} />
      <MilestoneWizardShell
        title="New D2C Product"
        icon={PackagePlus}
        steps={STEPS}
        step={step}
        onStepChange={(idx) => {
          if (idx <= step || validateStep(step)) setStep(idx);
        }}
        onBack={() => setStep((s) => Math.max(0, s - 1))}
        onNext={handleNext}
        onClose={onClose}
        onSubmit={handleSubmit}
        submitLabel={isSuperAdmin && cutoutFile ? 'Launch Product Live' : 'Create Product'}
        isSubmitting={saving}
        errorMsg={errorMsg}
        maxWidthClass="max-w-[820px]"
        bodyMinHeightClass="min-h-[380px]"
        headerActions={<D2cStageInfoButton stage={step as GuideStageIndex} />}
      >
        {step === 0 && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[#333333] mb-1">
                  <FieldColorBadge stage={0} id="name" />
                  <span>Product Name *</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter unique name (e.g. Veranda 3-Seater Lounge)"
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13.5px] focus:outline-none focus:border-[#FF7700]"
                  required
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  Link ERP Master Product (optional)
                </label>
                <select
                  value={masterProductId}
                  onChange={(e) => setMasterProductId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px]"
                >
                  <option value="">Standalone D2C listing</option>
                  {masterProducts.map((mp) => (
                    <option key={mp.id} value={mp.id}>
                      {mp.name} ({mp.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[#333333] mb-1.5">
                <FieldColorBadge stage={0} id="category" />
                <span>Category (sets tax HSN &amp; category spec template) *</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => {
                  const active = c.id === categoryId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryId(c.id)}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#000000] text-white border-[#000000]'
                          : 'bg-[#FAF8F5] text-[#333333] border-[#D8D3CB] hover:border-[#000000]'
                      }`}
                    >
                      {c.spaceName} · {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[#333333] mb-1">
                <FieldColorBadge stage={0} id="tagline" />
                <span>Unique Product Tagline *</span>
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Write a concise 1-line summary unique to this piece (shown on storefront cards)"
                className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px] focus:outline-none focus:border-[#FF7700]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Material</label>
                <select
                  value={materialFamily}
                  onChange={(e) => setMaterialFamily(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-[#D8D3CB] bg-white text-[12px]"
                >
                  <option value="Boucle">Boucle</option>
                  <option value="Outdoor Acrylic">Outdoor Acrylic</option>
                  <option value="Star Rope">Star Rope</option>
                  <option value="Flat Wicker">Flat Wicker</option>
                  <option value="Solid Timber">Solid Timber</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">HSN</label>
                <input
                  type="text"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] text-[12px] font-mono"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#6B7280] mb-1">
                  <FieldColorBadge stage={0} id="leadTime" />
                  <span>Lead Time</span>
                </label>
                <input
                  type="text"
                  value={leadTimeText}
                  onChange={(e) => setLeadTimeText(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] text-[12px]"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#6B7280] mb-1">
                  <FieldColorBadge stage={0} id="warranty" />
                  <span>Warranty</span>
                </label>
                <input
                  type="text"
                  value={warrantyText}
                  onChange={(e) => setWarrantyText(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] text-[12px]"
                />
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-[#6B7280] mb-1">Bestseller</span>
                <PillToggle
                  options={[
                    { value: 'yes', label: 'Yes' },
                    { value: 'no', label: 'No' },
                  ]}
                  value={isBestseller}
                  onChange={setIsBestseller}
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-bold text-[#000000] flex items-center gap-1.5">
                  <FieldColorBadge stage={1} id="sizeCards" />
                  <span>Add &amp; Verify Sizes ({sizes.length} active)</span>
                </div>
                <p className="text-[11.5px] text-[#6B7280]">
                  Tap presets or name a custom size (e.g. 4-Seater), then verify L × B × H mm.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customSizeName}
                  onChange={(e) => setCustomSizeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleAddCustomSize();
                    }
                  }}
                  placeholder="Custom name (e.g. 4-Seater)"
                  className="h-8 w-44 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12px] focus:outline-none focus:border-[#FF7700]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomSize}
                  className="h-8 px-3 rounded-lg bg-[#000000] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus size={13} />
                  <span>Add Custom Size</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {sizeTemplates.map((preset) => {
                const chosen = sizes.some((s) => s.code === preset.code);
                return (
                  <button
                    key={preset.code}
                    type="button"
                    onClick={() => toggleSizeTemplate(preset)}
                    className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      chosen
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-[#FAF8F5] text-[#333333] border-[#D8D3CB] hover:border-[#000000]'
                    }`}
                  >
                    {chosen ? <Check size={13} /> : <Plus size={12} />}
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {activeSize && (
              <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {sizes.map((sz, idx) => (
                      <button
                        key={sz.code}
                        type="button"
                        onClick={() => setActiveSizeIdx(idx)}
                        className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                          idx === activeSizeIdx
                            ? 'bg-[#000000] text-white'
                            : 'bg-white border border-[#D8D3CB] text-[#333333]'
                        }`}
                      >
                        {sz.label} · L {sz.lMm} × B {sz.bMm} × H {sz.hMm}
                      </button>
                    ))}
                  </div>
                  {sizes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSizes((prev) => prev.filter((_, i) => i !== activeSizeIdx));
                        setActiveSizeIdx(0);
                      }}
                      className="text-[11.5px] font-semibold text-[#E74C3C] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={12} /> Remove Size
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-1 text-[11px] font-semibold text-[#6B7280] mb-1">
                      <FieldColorBadge stage={1} id="selectedPill" />
                      <span>Size Label (editable) *</span>
                    </label>
                    <input
                      type="text"
                      value={activeSize.label}
                      placeholder="e.g. 4-Seater, L-Corner"
                      onChange={(e) => {
                        const nextLabel = e.target.value;
                        setSizes((prev) =>
                          prev.map((s, i) =>
                            i === activeSizeIdx
                              ? {
                                  ...s,
                                  label: nextLabel,
                                  code: s.isCustom
                                    ? makeCustomSizeCode(nextLabel || `custom-${i + 1}`, prev, i)
                                    : s.code,
                                }
                              : s
                          )
                        );
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px] focus:outline-none focus:border-[#FF7700]"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-[11px] font-semibold text-[#6B7280] mb-1">
                      <FieldColorBadge stage={1} id="dimensionsLeft" />
                      <span>L (mm) *</span>
                    </label>
                    <input
                      type="number"
                      value={activeSize.lMm}
                      onChange={(e) =>
                        setSizes((prev) =>
                          prev.map((s, i) => (i === activeSizeIdx ? { ...s, lMm: Number(e.target.value) } : s))
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">B (mm) *</label>
                    <input
                      type="number"
                      value={activeSize.bMm}
                      onChange={(e) =>
                        setSizes((prev) =>
                          prev.map((s, i) => (i === activeSizeIdx ? { ...s, bMm: Number(e.target.value) } : s))
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">H (mm) *</label>
                    <input
                      type="number"
                      value={activeSize.hMm}
                      onChange={(e) =>
                        setSizes((prev) =>
                          prev.map((s, i) => (i === activeSizeIdx ? { ...s, hMm: Number(e.target.value) } : s))
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Fabric (m)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={activeSize.fabricMeters}
                      onChange={(e) =>
                        setSizes((prev) =>
                          prev.map((s, i) =>
                            i === activeSizeIdx ? { ...s, fabricMeters: Number(e.target.value) } : s
                          )
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="text"
                  value={shadeSearch}
                  onChange={(e) => setShadeSearch(e.target.value)}
                  placeholder="Search Fabric Book or Shade name..."
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-[#D8D3CB] text-[12px]"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveBookCode('ALL')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    activeBookCode === 'ALL'
                      ? 'bg-[#000000] text-white'
                      : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
                  }`}
                >
                  All Books
                </button>
                {books.slice(0, 9).map((b) => (
                  <button
                    key={b.code}
                    type="button"
                    onClick={() => setActiveBookCode(b.code)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      activeBookCode === b.code
                        ? 'bg-[#000000] text-white'
                        : 'bg-[#FAF8F5] border border-[#D8D3CB] text-[#333333]'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {visibleBookShades.map((sh) => {
                  const isPicked = offeredShadeCodes.includes(sh.code);
                  const dupOwner = pickedNamesLower.get(sh.name.trim().toLowerCase());
                  const blocked = Boolean(dupOwner && dupOwner !== sh.code);
                  return (
                    <button
                      key={sh.code}
                      type="button"
                      disabled={blocked}
                      onClick={() => toggleShade(sh.code, sh.name)}
                      className={`px-2 py-1.5 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                        isPicked
                          ? 'bg-[#FAF8F5] border-[#000000] ring-1 ring-[#000000] cursor-pointer'
                          : blocked
                            ? 'opacity-40 border-[#E5DFD3] cursor-not-allowed'
                            : 'bg-white border-[#E5DFD3] hover:border-[#000000] cursor-pointer'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: sh.hex || '#888' }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-semibold text-[#000000] truncate">{sh.name}</span>
                        <span className="block text-[9.5px] text-[#6B7280] truncate">{sh.code}</span>
                      </span>
                      {isPicked && <Check size={12} className="text-[#000000] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="text-[12px] font-bold text-[#000000] flex items-center gap-1.5">
                  <FieldColorBadge stage={2} id="shadesGrid" />
                  <span>Selected Shades ({offeredShadeCodes.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {offeredShadeCodes.map((code, idx) => {
                    const sh = shadeLookup.get(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setOfferedShadeCodes((prev) => prev.filter((c) => c !== code))}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#D8D3CB] text-[11px] hover:border-[#E74C3C] cursor-pointer"
                        title="Click to remove"
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: sh?.hex || '#888' }}
                        />
                        <span className="font-semibold text-[#000000]">
                          {idx === 0 ? '★ ' : ''}
                          {sh?.name || code}
                        </span>
                      </button>
                    );
                  })}
                  {offeredShadeCodes.length === 0 && (
                    <span className="text-[11px] text-[#6B7280]">
                      Pick exact Fabric Book shades offered on this product (first picked = hero default).
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E5DFD3]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#333333] inline-flex items-center gap-1">
                    <FieldColorBadge stage={2} id="ownFabric" />
                    <span>Own Fabric (Send)</span>
                  </span>
                  <PillToggle
                    options={[
                      { value: 'yes', label: 'Yes' },
                      { value: 'no', label: 'No' },
                    ]}
                    value={ownFabricSend}
                    onChange={setOwnFabricSend}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#333333]">Own Fabric Pickup</span>
                  <PillToggle
                    options={[
                      { value: 'yes', label: 'Yes' },
                      { value: 'no', label: 'No' },
                    ]}
                    value={ownFabricCollect}
                    onChange={setOwnFabricCollect}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#333333] inline-flex items-center gap-1">
                    <FieldColorBadge stage={2} id="books17" />
                    <span>17 Fabric Books</span>
                  </span>
                  <PillToggle
                    options={[
                      { value: 'yes', label: 'On' },
                      { value: 'no', label: 'Off' },
                    ]}
                    value={allowExtended}
                    onChange={setAllowExtended}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-bold text-[#000000]">Enter Exact MRP &amp; Discount</span>
                {sizes.length > 1 && sizes[0]?.mrpInr && (
                  <button
                    type="button"
                    onClick={() =>
                      setSizes((prev) =>
                        prev.map((s) => ({
                          ...s,
                          mrpInr: prev[0].mrpInr,
                          discountPct: prev[0].discountPct,
                        }))
                      )
                    }
                    className="text-[11px] font-semibold text-[#FF7700] cursor-pointer hover:underline"
                  >
                    Copy 1st price to all
                  </button>
                )}
              </div>

              <div className="grid grid-cols-12 gap-2 px-2.5 text-[10.5px] font-bold text-[#6B7280] uppercase tracking-wider">
                <div className="col-span-4">Size &amp; Net Price</div>
                <div className="col-span-5 flex items-center gap-1">
                  <FieldColorBadge stage={3} id="mrp" />
                  <span>MRP (₹) *</span>
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <FieldColorBadge stage={3} id="discount" />
                  <span>Disc (%)</span>
                </div>
              </div>

              <div className="space-y-2">
                {sizes.map((sz, idx) => {
                  const mrpNum = Number(sz.mrpInr || 0);
                  const discNum = Number(sz.discountPct || 0);
                  const selling = mrpNum > 0 ? computeSellingInr(mrpNum, discNum) : 0;
                  const saved = mrpNum > 0 && selling > 0 ? Math.max(0, mrpNum - selling) : 0;
                  return (
                    <div key={`${sz.code}-${idx}`} className="bg-white border border-[#E5DFD3] rounded-lg p-2.5 grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-4 min-w-0">
                        <div className="text-[12px] font-bold text-[#000000] truncate">{sz.label}</div>
                        <div className="text-[10px] text-[#6B7280] truncate">
                          {selling > 0
                            ? `Sell ₹${selling.toLocaleString('en-IN')}${saved > 0 ? ` · Save ₹${saved.toLocaleString('en-IN')}` : ''}`
                            : 'Enter MRP'}
                        </div>
                      </div>
                      <div className="col-span-5 relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#6B7280]">₹</span>
                        <input
                          type="number"
                          min={100}
                          placeholder="MRP ₹ *"
                          aria-label={`MRP in Rupees for ${sz.label}`}
                          value={sz.mrpInr}
                          onChange={(e) =>
                            setSizes((p) => p.map((x, i) => (i === idx ? { ...x, mrpInr: e.target.value } : x)))
                          }
                          className="w-full h-8 pl-5 pr-2 rounded border border-[#D8D3CB] text-[12px] font-semibold"
                        />
                      </div>
                      <div className="col-span-3 relative">
                        <input
                          type="number"
                          min={0}
                          max={90}
                          placeholder="0"
                          aria-label={`Discount percent for ${sz.label}`}
                          value={sz.discountPct}
                          onChange={(e) =>
                            setSizes((p) =>
                              p.map((x, i) => (i === idx ? { ...x, discountPct: e.target.value } : x))
                            )
                          }
                          className="w-full h-8 pl-2 pr-8 rounded border border-[#D8D3CB] text-[12px]"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#6B7280]">% off</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-2.5">
              <div className="border border-[#D8D3CB] rounded-xl p-3 bg-white flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] flex items-center justify-center overflow-hidden shrink-0">
                  {cutoutPreview ? (
                    <img src={cutoutPreview} alt="Main product cutout" className="w-full h-full object-contain p-1" />
                  ) : (
                    <Upload size={16} className="text-[#6B7280]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-bold text-[#000000] flex items-center gap-1.5">
                    <FieldColorBadge stage={3} id="cutout" />
                    <span>Main Product Cutout Photo</span>
                  </div>
                  <div className="text-[10.5px] text-[#6B7280] truncate">
                    {cutoutFile ? cutoutFile.name : 'Required for Live status (studio background cutout)'}
                  </div>
                  <label className="mt-1 inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#000000] text-white text-[11px] font-semibold cursor-pointer">
                    <ImagePlus size={12} />
                    <span>{cutoutFile ? 'Replace Cutout' : 'Upload Main Cutout'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleCutoutPick(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              {offeredShadeCodes.length > 1 && (
                <div className="border border-[#E5DFD3] rounded-xl p-2.5 bg-[#FAF8F5] space-y-1.5">
                  <div className="text-[11px] font-bold text-[#333333]">
                    Extra Shade Cutouts (optional)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {offeredShadeCodes.slice(1, 5).map((code) => {
                      const sh = shadeLookup.get(code);
                      const picked = Boolean(extraShadeCutouts[code]);
                      return (
                        <label
                          key={code}
                          className={`px-2 py-1 rounded-full text-[10.5px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                            picked ? 'bg-[#EAF9F0] border-[#27AE60] text-[#1E8449]' : 'bg-white border-[#D8D3CB]'
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sh?.hex || '#888' }} />
                          <span>{sh?.name || code}{picked ? ' ✓' : ''}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) setExtraShadeCutouts((p) => ({ ...p, [code]: f }));
                            }}
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="border border-[#D8D3CB] rounded-xl p-3 bg-white space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[12px] font-bold text-[#000000] flex items-center gap-1.5">
                      <FieldColorBadge stage={3} id="roomPhotos" />
                      <span>Room / Lifestyle Photos ({roomFiles.length})</span>
                    </div>
                    <div className="text-[10.5px] text-[#6B7280]">Add styled room views (up to 4)</div>
                  </div>
                  <label className="h-7 px-2.5 rounded-lg bg-[#FF7700] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                    <Upload size={12} />
                    <span>Select Photos</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleRoomPick(e.target.files)}
                    />
                  </label>
                </div>
                {roomPreviews.length > 0 && (
                  <div className="flex gap-2">
                    {roomPreviews.map((url, idx) => (
                      <div key={idx} className="w-14 h-10 rounded-lg overflow-hidden border border-[#E5DFD3]">
                        <img src={url} alt={`Room ${idx + 1}`} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {(
                  [
                    ['specs', `1. Architectural Specs (${masterSpecRows.length + extraSpecs.length})`],
                    ['copy', '2. Website Copy & SEO'],
                    ['options', `3. Options (${extraOptions.length}) & FAQs (${faqs.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setReviewSub(id)}
                    className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold border cursor-pointer ${
                      reviewSub === id
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-[#FAF8F5] text-[#333333] border-[#D8D3CB]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {seoTitle.trim() && seoDescription.trim().length >= 120 && intro.trim() ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#27AE60]">
                  <CheckCircle2 size={13} /> Copy Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF7700]">
                  <AlertCircle size={13} /> Fill Specs &amp; Website Copy
                </span>
              )}
            </div>

            {reviewSub === 'specs' && (
              <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[#000000] flex items-center gap-1.5">
                    <FieldColorBadge stage={4} id="specsFaqs" />
                    <span>Enter Product Specifications (required rows from Category)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExtraSpecs((prev) => [...prev, { name: '', kind: 'fixed', value: '' }])
                    }
                    className="h-7 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} /> Add Spec
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {masterSpecRows.slice(0, 6).map((ms) => {
                    const placeholderVal = /\[[^\]]+\]/.test(ms.value) ? ms.value.replace(/[\[\]]/g, '') : 'Enter value...';
                    const rawVal = specsValues[ms.name] ?? (/\[[^\]]+\]/.test(ms.value) ? '' : ms.value);
                    return (
                      <div key={ms.name}>
                        <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-0.5">
                          {ms.name} *
                        </label>
                        <input
                          type="text"
                          value={rawVal}
                          placeholder={placeholderVal}
                          onChange={(e) => setSpecsValues((p) => ({ ...p, [ms.name]: e.target.value }))}
                          className="w-full h-8 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12px]"
                        />
                      </div>
                    );
                  })}
                  {extraSpecs.slice(0, 2).map((es, idx) => (
                    <div key={idx} className="flex gap-1.5">
                      <input
                        type="text"
                        value={es.name}
                        placeholder="Spec name"
                        onChange={(e) =>
                          setExtraSpecs((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                        }
                        className="w-1/3 h-8 px-2 rounded border border-[#D8D3CB] bg-white text-[11.5px]"
                      />
                      <input
                        type="text"
                        value={es.value}
                        placeholder="Spec value"
                        onChange={(e) =>
                          setExtraSpecs((p) => p.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))
                        }
                        className="flex-1 h-8 px-2 rounded border border-[#D8D3CB] bg-white text-[11.5px]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {reviewSub === 'copy' && (
              <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-bold text-[#000000]">
                    Write Unique Website Copy &amp; Search Tags
                  </span>
                  <button
                    type="button"
                    onClick={handleManualDraftAssist}
                    className="h-7 px-2.5 rounded-lg bg-[#000000] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles size={11} /> Suggest Starter Draft
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-0.5">
                      SEO Title ({seoTitle.length}/50 chars)
                    </label>
                    <input
                      type="text"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      placeholder="e.g. Veranda 3-Seater Sofa | D'furn"
                      className="w-full h-8 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-0.5">
                      SEO Description ({seoDescription.length}/160 chars, 120 to 160)
                    </label>
                    <input
                      type="text"
                      value={seoDescription}
                      onChange={(e) => setSeoDescription(e.target.value)}
                      placeholder="120-160 character search summary specific to this product"
                      className="w-full h-8 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-0.5">Intro Line</label>
                    <textarea
                      rows={3}
                      value={intro}
                      onChange={(e) => setIntro(e.target.value)}
                      placeholder="What makes this piece distinctive?"
                      className="w-full p-2 rounded border border-[#D8D3CB] bg-white text-[11.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#6B7280] mb-0.5">
                      Description Paragraph
                    </label>
                    <textarea
                      rows={3}
                      value={paragraphsText}
                      onChange={(e) => setParagraphsText(e.target.value)}
                      placeholder="Joinery, comfort, dimensions overview..."
                      className="w-full p-2 rounded border border-[#D8D3CB] bg-white text-[11.5px]"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-[10.5px] font-semibold text-[#6B7280] mb-0.5">
                      <FieldColorBadge stage={4} id="highlights" />
                      <span>3 to 5 Bullet Highlights</span>
                    </label>
                    <textarea
                      rows={3}
                      value={highlightsText}
                      onChange={(e) => setHighlightsText(e.target.value)}
                      placeholder="One bullet per line..."
                      className="w-full p-2 rounded border border-[#D8D3CB] bg-white text-[11.5px]"
                    />
                  </div>
                </div>
              </div>
            )}

            {reviewSub === 'options' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-3.5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-[#000000] flex items-center gap-1.5">
                      <FieldColorBadge stage={4} id="options" />
                      <span>Custom Option Groups</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExtraOptions((prev) => [
                          ...prev,
                          {
                            id: `opt-${prev.length + 1}`,
                            label: 'Frame Finish',
                            kind: 'values',
                            defaultCode: 'TEAK',
                            values: [
                              { code: 'TEAK', name: 'Natural Teak', hex: '#9c744c', priceDeltaPaise: 0 },
                              { code: 'WALNUT', name: 'Dark Walnut', hex: '#4f3b2c', priceDeltaPaise: 250000 },
                            ],
                          },
                        ])
                      }
                      className="h-7 px-2.5 rounded-lg bg-[#000000] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Layers size={11} /> Add Option Group
                    </button>
                  </div>
                  {extraOptions.length === 0 ? (
                    <p className="text-[11.5px] text-[#6B7280]">No product-specific options added.</p>
                  ) : (
                    extraOptions.map((opt, idx) => (
                      <div key={idx} className="p-2 rounded bg-white border border-[#D8D3CB] flex justify-between text-[11.5px]">
                        <span className="font-bold">{opt.label}</span>
                        <button type="button" onClick={() => setExtraOptions((p) => p.filter((_, i) => i !== idx))} className="text-[#E74C3C] cursor-pointer">
                          Remove
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-[#000000] flex items-center gap-1.5">
                      <FieldColorBadge stage={4} id="specsFaqs" />
                      <span>Buyer FAQs</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFaqs((p) => [...p, { q: '', a: '' }])}
                      className="h-7 px-2.5 rounded-lg border border-[#D8D3CB] bg-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={11} /> Add FAQ
                    </button>
                  </div>
                  {faqs.slice(0, 2).map((f, idx) => (
                    <div key={idx} className="space-y-1 bg-white p-2 rounded border border-[#D8D3CB]">
                      <input
                        type="text"
                        value={f.q}
                        placeholder="Question..."
                        onChange={(e) => setFaqs((p) => p.map((x, i) => (i === idx ? { ...x, q: e.target.value } : x)))}
                        className="w-full h-7 px-2 rounded border border-[#E5DFD3] text-[11px]"
                      />
                      <input
                        type="text"
                        value={f.a}
                        placeholder="Answer..."
                        onChange={(e) => setFaqs((p) => p.map((x, i) => (i === idx ? { ...x, a: e.target.value } : x)))}
                        className="w-full h-7 px-2 rounded border border-[#E5DFD3] text-[11px]"
                      />
                    </div>
                  ))}
                  {faqs.length === 0 && (
                    <p className="text-[11.5px] text-[#6B7280]">Add 2 buyer Q&amp;As to improve product page answers.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </MilestoneWizardShell>
    </>
  );
}
