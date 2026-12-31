'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  StatusBadge,
  formatRupeesFromPaise,
} from './AdminUIPrimitives';
import type { ProductReadinessReport } from '@/lib/d2c/readiness';
import { isVariantPriceVerified } from '@/lib/d2c/pricing-engine';
import { normalizeExtraSpecItem, type NormalizedExtraSpec } from '@/lib/d2c/spec-helpers';
import ProductSpecsTab, { type ProductSizeRow } from './ProductSpecsTab';
import ProductVariantsTab from './ProductVariantsTab';
import ProductTextTab from './ProductTextTab';

interface ProductEditorProps {
  initialProduct: any;
  initialReadiness: ProductReadinessReport;
  books: any[];
  shades: any[];
  masterProducts?: Array<{ id: string; code: string; name: string; processChart?: unknown; bom?: unknown }>;
  erpVariants?: Array<{ id: string; code: string; name: string; masterProductId: string }>;
  currentUserId: string;
  canEdit: boolean;
  canApprove: boolean;
}

type EditorTab = 'specs' | 'options' | 'variants' | 'media' | 'copy';

export default function ProductEditorClient({
  initialProduct,
  initialReadiness,
  books,
  shades,
  masterProducts = [],
  erpVariants = [],
  currentUserId,
  canEdit,
  canApprove,
}: ProductEditorProps) {
  const [product, setProduct] = useState(initialProduct);
  const [readiness, setReadiness] = useState<ProductReadinessReport>(initialReadiness);
  const [tab, setTab] = useState<EditorTab>('specs');
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState<string>(product.name);
  const [tagline, setTagline] = useState<string>(product.tagline || '');
  const [masterProductId, setMasterProductId] = useState<string>(product.masterProductId || '');
  const [hsnCode, setHsnCode] = useState<string>(product.hsnCode || product.category?.hsnCode || '9403');
  const [leadTimeText, setLeadTimeText] = useState<string>(product.leadTimeText || '');
  const [warrantyText, setWarrantyText] = useState<string>(product.warrantyText || '');
  const [isBestseller, setIsBestseller] = useState<'yes' | 'no'>(product.isBestseller ? 'yes' : 'no');
  const [allowExtendedBooks, setAllowExtendedBooks] = useState<'yes' | 'no'>(
    product.allowExtendedFabricBooks ? 'yes' : 'no'
  );
  const [ownFabricSend, setOwnFabricSend] = useState<'yes' | 'no'>(product.ownFabricSend ? 'yes' : 'no');
  const [ownFabricCollect, setOwnFabricCollect] = useState<'yes' | 'no'>(product.ownFabricCollect ? 'yes' : 'no');

  const [sizes, setSizes] = useState<ProductSizeRow[]>(
    Array.isArray(product.sizesJson) ? product.sizesJson : []
  );
  const [offeredShadeCodes, setOfferedShadeCodes] = useState<string[]>(product.offeredShadeCodes || []);
  const [specsValues, setSpecsValues] = useState<Record<string, string>>(
    product.specsValuesJson && typeof product.specsValuesJson === 'object' ? product.specsValuesJson : {}
  );
  const [hiddenSpecs, setHiddenSpecs] = useState<string[]>(product.hiddenSpecs || []);
  const [extraSpecs, setExtraSpecs] = useState<NormalizedExtraSpec[]>(() =>
    ((Array.isArray(product.extraSpecsJson) ? product.extraSpecsJson : []) as unknown[])
      .map(normalizeExtraSpecItem)
      .filter((s): s is NormalizedExtraSpec => Boolean(s))
  );
  const [extraOptions, setExtraOptions] = useState<any[]>(
    Array.isArray(product.extraOptionsJson) ? product.extraOptionsJson : []
  );
  const [mainVariantKey, setMainVariantKey] = useState<string>(product.mainVariantKey || '');

  const [intro, setIntro] = useState<string>(product.intro || '');
  const [paragraphsText, setParagraphsText] = useState<string>(
    (product.descriptionParagraphs || []).join('\n\n')
  );
  const [highlightsText, setHighlightsText] = useState<string>((product.highlights || []).join('\n'));
  const [faqs, setFaqs] = useState<Array<{ q: string; a: string }>>(
    Array.isArray(product.faqsJson) ? product.faqsJson : []
  );
  const [seoTitle, setSeoTitle] = useState<string>(product.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState<string>(product.seoDescription || '');
  const [altTexts, setAltTexts] = useState<Record<string, string>>(
    (product.altTextsJson && typeof product.altTextsJson === 'object' ? product.altTextsJson : {}) as Record<
      string,
      string
    >
  );

  const [priceEdits, setPriceEdits] = useState<
    Record<string, { mrpInr: string; discountPct: string; erpVariantId?: string }>
  >({});

  const buildDraftSnapshot = (src: {
    name: string;
    tagline: string;
    masterProductId: string;
    hsnCode: string;
    leadTimeText: string;
    warrantyText: string;
    isBestseller: 'yes' | 'no';
    allowExtendedBooks: 'yes' | 'no';
    ownFabricSend: 'yes' | 'no';
    ownFabricCollect: 'yes' | 'no';
    sizes: ProductSizeRow[];
    offeredShadeCodes: string[];
    specsValues: Record<string, string>;
    hiddenSpecs: string[];
    extraSpecs: NormalizedExtraSpec[];
    extraOptions: any[];
    mainVariantKey: string;
    intro: string;
    paragraphsText: string;
    highlightsText: string;
    faqs: Array<{ q: string; a: string }>;
    seoTitle: string;
    seoDescription: string;
    altTexts: Record<string, string>;
  }) => JSON.stringify(src);

  const savedSnapshot = useMemo(
    () =>
      buildDraftSnapshot({
        name: product.name,
        tagline: product.tagline || '',
        masterProductId: product.masterProductId || '',
        hsnCode: product.hsnCode || product.category?.hsnCode || '9403',
        leadTimeText: product.leadTimeText || '',
        warrantyText: product.warrantyText || '',
        isBestseller: product.isBestseller ? 'yes' : 'no',
        allowExtendedBooks: product.allowExtendedFabricBooks ? 'yes' : 'no',
        ownFabricSend: product.ownFabricSend ? 'yes' : 'no',
        ownFabricCollect: product.ownFabricCollect ? 'yes' : 'no',
        sizes: Array.isArray(product.sizesJson) ? product.sizesJson : [],
        offeredShadeCodes: product.offeredShadeCodes || [],
        specsValues:
          product.specsValuesJson && typeof product.specsValuesJson === 'object' ? product.specsValuesJson : {},
        hiddenSpecs: product.hiddenSpecs || [],
        extraSpecs: ((Array.isArray(product.extraSpecsJson) ? product.extraSpecsJson : []) as unknown[])
          .map(normalizeExtraSpecItem)
          .filter((s): s is NormalizedExtraSpec => Boolean(s)),
        extraOptions: Array.isArray(product.extraOptionsJson) ? product.extraOptionsJson : [],
        mainVariantKey: product.mainVariantKey || '',
        intro: product.intro || '',
        paragraphsText: (product.descriptionParagraphs || []).join('\n\n'),
        highlightsText: (product.highlights || []).join('\n'),
        faqs: Array.isArray(product.faqsJson) ? product.faqsJson : [],
        seoTitle: product.seoTitle || '',
        seoDescription: product.seoDescription || '',
        altTexts: (product.altTextsJson && typeof product.altTextsJson === 'object'
          ? product.altTextsJson
          : {}) as Record<string, string>,
      }),
    [product]
  );

  const currentSnapshot = useMemo(
    () =>
      buildDraftSnapshot({
        name,
        tagline,
        masterProductId,
        hsnCode,
        leadTimeText,
        warrantyText,
        isBestseller,
        allowExtendedBooks,
        ownFabricSend,
        ownFabricCollect,
        sizes,
        offeredShadeCodes,
        specsValues,
        hiddenSpecs,
        extraSpecs,
        extraOptions,
        mainVariantKey,
        intro,
        paragraphsText,
        highlightsText,
        faqs,
        seoTitle,
        seoDescription,
        altTexts,
      }),
    [
      name,
      tagline,
      masterProductId,
      hsnCode,
      leadTimeText,
      warrantyText,
      isBestseller,
      allowExtendedBooks,
      ownFabricSend,
      ownFabricCollect,
      sizes,
      offeredShadeCodes,
      specsValues,
      hiddenSpecs,
      extraSpecs,
      extraOptions,
      mainVariantKey,
      intro,
      paragraphsText,
      highlightsText,
      faqs,
      seoTitle,
      seoDescription,
      altTexts,
    ]
  );

  const isDirty = savedSnapshot !== currentSnapshot;

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const discardChanges = () => {
    setName(product.name);
    setTagline(product.tagline || '');
    setMasterProductId(product.masterProductId || '');
    setHsnCode(product.hsnCode || product.category?.hsnCode || '9403');
    setLeadTimeText(product.leadTimeText || '');
    setWarrantyText(product.warrantyText || '');
    setIsBestseller(product.isBestseller ? 'yes' : 'no');
    setAllowExtendedBooks(product.allowExtendedFabricBooks ? 'yes' : 'no');
    setOwnFabricSend(product.ownFabricSend ? 'yes' : 'no');
    setOwnFabricCollect(product.ownFabricCollect ? 'yes' : 'no');
    setSizes(Array.isArray(product.sizesJson) ? product.sizesJson : []);
    setOfferedShadeCodes(product.offeredShadeCodes || []);
    setSpecsValues(
      product.specsValuesJson && typeof product.specsValuesJson === 'object' ? product.specsValuesJson : {}
    );
    setHiddenSpecs(product.hiddenSpecs || []);
    setExtraSpecs(
      ((Array.isArray(product.extraSpecsJson) ? product.extraSpecsJson : []) as unknown[])
        .map(normalizeExtraSpecItem)
        .filter((s): s is NormalizedExtraSpec => Boolean(s))
    );
    setExtraOptions(Array.isArray(product.extraOptionsJson) ? product.extraOptionsJson : []);
    setMainVariantKey(product.mainVariantKey || '');
    setIntro(product.intro || '');
    setParagraphsText((product.descriptionParagraphs || []).join('\n\n'));
    setHighlightsText((product.highlights || []).join('\n'));
    setFaqs(Array.isArray(product.faqsJson) ? product.faqsJson : []);
    setSeoTitle(product.seoTitle || '');
    setSeoDescription(product.seoDescription || '');
    setAltTexts(
      (product.altTextsJson && typeof product.altTextsJson === 'object' ? product.altTextsJson : {}) as Record<
        string,
        string
      >
    );
    toast.info('Discarded unsaved edits.');
  };

  const linkedMasterSummary = useMemo(() => {
    const m = masterProducts.find((x) => x.id === masterProductId);
    if (!m) return null;
    const procChart = m.processChart && typeof m.processChart === 'object' ? (m.processChart as Record<string, unknown[]>) : {};
    const processCount = Object.values(procChart).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );
    const bomObj = m.bom && typeof m.bom === 'object' ? (m.bom as { sections?: Record<string, { parts?: any[] }> }) : {};
    const allParts = Object.values(bomObj.sections || {}).flatMap((s) => (Array.isArray(s?.parts) ? s.parts : []));
    const mappedMaterialCount = allParts.filter((p) => p?.materialId || p?.materialCode).length;
    return {
      code: m.code,
      name: m.name,
      processCount,
      bomPartCount: allParts.length,
      mappedMaterialCount,
    };
  }, [masterProductId, masterProducts]);

  const startingPriceLabel = useMemo(() => {
    const prices = (product.variants || [])
      .filter((v: any) => v.isActive !== false && isVariantPriceVerified(v) && v.sellingPaise > 0)
      .map((v: any) => v.sellingPaise as number);
    return prices.length ? formatRupeesFromPaise(Math.min(...prices)) : '–';
  }, [product.variants]);

  const reloadProduct = async () => {
    const res = await fetch(`/api/d2c-admin/products/${product.slug}`);
    const data = await res.json();
    if (data.ok) {
      setProduct(data.product);
      setReadiness(data.readiness);
    }
  };

  const saveProductFields = async (overridePatch?: Record<string, unknown>) => {
    setSaving(true);
    try {
      const payload = overridePatch ?? {
        name: name.trim(),
        tagline: tagline.trim(),
        masterProductId: masterProductId || null,
        hsnCode: hsnCode.trim(),
        leadTimeText: leadTimeText.trim(),
        warrantyText: warrantyText.trim(),
        isBestseller: isBestseller === 'yes',
        allowExtendedFabricBooks: allowExtendedBooks === 'yes',
        ownFabricSend: ownFabricSend === 'yes',
        ownFabricCollect: ownFabricCollect === 'yes',
        sizesJson: sizes,
        offeredShadeCodes,
        specsValuesJson: specsValues,
        hiddenSpecs,
        extraSpecsJson: extraSpecs
          .filter((s) => s.name.trim())
          .map((s) => ({ name: s.name.trim(), kind: 'fixed' as const, value: s.value })),
        extraOptionsJson: extraOptions,
        mainVariantKey: mainVariantKey || null,
        intro: intro.trim(),
        descriptionParagraphs: paragraphsText
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean),
        highlights: highlightsText
          .split('\n')
          .map((h) => h.trim())
          .filter(Boolean),
        faqsJson: faqs.filter((f) => f.q.trim() && f.a.trim()),
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim(),
        altTextsJson: altTexts,
      };

      const res = await fetch(`/api/d2c-admin/products/${product.slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save product.');
        return;
      }
      setProduct((prev: any) => ({ ...prev, ...data.product }));
      setReadiness(data.readiness);
      toast.success('Saved and synced variant matrix.');
    } finally {
      setSaving(false);
    }
  };

  const saveVariantPrice = async (variant: any) => {
    const edit = priceEdits[variant.variantKey];
    if (!edit) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/variants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sizeCode: variant.sizeCode,
          sizeLabel: variant.sizeLabel,
          shadeCode: variant.shadeCode,
          shadeName: variant.shadeName,
          isOwnFabric: variant.isOwnFabric,
          mrpInr: edit.mrpInr ? Number(edit.mrpInr) : undefined,
          discountPct: edit.discountPct !== '' ? Number(edit.discountPct) : undefined,
          erpVariantId: edit.erpVariantId !== undefined ? edit.erpVariantId || null : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save variant.');
        return;
      }
      setPriceEdits((prev) => {
        const copy = { ...prev };
        delete copy[variant.variantKey];
        return copy;
      });
      toast.success(`Saved ${variant.variantKey}. Ready for maker-checker verify.`);
      await reloadProduct();
    } finally {
      setSaving(false);
    }
  };

  const handleBulkPrice = async (sizeCode: string, mrpInr: number, discountPct: number) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/variants`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sizeCode,
          mrpInr,
          discountPct,
          autoVerify: canApprove,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Bulk pricing failed.');
        return;
      }
      toast.success(`Applied MRP ₹${mrpInr.toLocaleString('en-IN')} across ${data.updatedCount} variant(s).`);
      await reloadProduct();
    } finally {
      setSaving(false);
    }
  };

  const handleAutoFillCopy = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/ai-draft`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.draft) {
        const d = data.draft;
        const nextSeoTitle = seoTitle.trim() || d.seoTitle;
        const nextSeoDesc = seoDescription.trim() || d.seoDescription;
        const nextIntro = intro.trim() || d.intro;
        const nextPara = paragraphsText.trim() || (d.descriptionParagraphs || []).join('\n\n');
        const nextHi = highlightsText.trim() || (d.highlights || []).join('\n');
        const nextAlt = { ...(d.altTexts || {}), ...altTexts };
        setSeoTitle(nextSeoTitle);
        setSeoDescription(nextSeoDesc);
        setIntro(nextIntro);
        setParagraphsText(nextPara);
        setHighlightsText(nextHi);
        setAltTexts(nextAlt);
        toast.success('Filled empty SEO, highlights & shade alt texts. Saving...');
        await saveProductFields({
          seoTitle: nextSeoTitle,
          seoDescription: nextSeoDesc,
          intro: nextIntro,
          descriptionParagraphs: nextPara.split(/\n{2,}/).filter(Boolean),
          highlights: nextHi.split('\n').filter(Boolean),
          altTextsJson: nextAlt,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const verifyVariants = async (keys: string[]) => {
    if (!keys.length) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/variants`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantKeys: keys }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not verify prices.');
        return;
      }
      toast.success(`Verified ${data.verifiedIds.length} variant(s).`);
      await reloadProduct();
    } finally {
      setSaving(false);
    }
  };

  const handleUploadVariantCutout = async (variantKey: string, file: File) => {
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('target', 'variant');
      fd.append('variantKey', variantKey);
      fd.append('file', file);
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/media`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Upload failed.');
        return;
      }
      toast.success(`Uploaded cutout for ${variantKey}.`);
      await reloadProduct();
    } finally {
      setSaving(false);
    }
  };

  const handleBulkUploadCutouts = async (files: FileList) => {
    const activeVars = (product.variants || []).filter((v: any) => v.isActive !== false);
    const matched: Array<{ variantKey: string; file: File }> = [];
    for (const file of Array.from(files)) {
      const stem = file.name.toLowerCase().replace(/\.[^.]+$/, '');
      const hit = activeVars.find((v: any) => {
        const keySlug = v.variantKey.toLowerCase().replace(':', '-');
        const skuSlug = v.sku.toLowerCase();
        return stem === keySlug || stem === skuSlug || stem.includes(keySlug) || stem.includes(skuSlug);
      });
      if (hit) matched.push({ variantKey: hit.variantKey, file });
    }
    if (matched.length === 0) {
      toast.error('No filenames matched variant keys (e.g. 3s-novel-07.webp or SKU).');
      return;
    }
    setSaving(true);
    let okCount = 0;
    try {
      for (const item of matched) {
        const fd = new FormData();
        fd.append('target', 'variant');
        fd.append('variantKey', item.variantKey);
        fd.append('file', item.file);
        const res = await fetch(`/api/d2c-admin/products/${product.slug}/media`, {
          method: 'POST',
          body: fd,
        });
        if (res.ok) okCount++;
      }
      toast.success(`Uploaded ${okCount} of ${matched.length} matched variant photo(s).`);
      await reloadProduct();
    } finally {
      setSaving(false);
    }
  };

  const handleUploadLifestyle = async (file: File, kind: string) => {
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('target', 'lifestyle');
      fd.append('kind', kind);
      fd.append('altText', `${product.name} ${kind} view`);
      fd.append('file', file);
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/media`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Upload failed.');
        return;
      }
      toast.success('Uploaded lifestyle media (pending dual-person approval).');
      await reloadProduct();
    } finally {
      setSaving(false);
    }
  };

  const handleMediaApprove = async (mediaId: string, approve: boolean) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/media`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaId, approve }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Approval failed.');
        return;
      }
      toast.success(approve ? 'Media approved for /showcase.' : 'Media unapproved.');
      await reloadProduct();
    } finally {
      setSaving(false);
    }
  };

  const openCustomerPreview = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/preview-link`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.previewPath) {
        toast.error(data.error || 'Could not generate preview link.');
        return;
      }
      window.open(data.previewPath, '_blank', 'noopener,noreferrer');
    } finally {
      setSaving(false);
    }
  };

  const stateBadge =
    readiness.state === 'live'
      ? { tone: 'green' as const, label: 'Live on /showcase' }
      : readiness.state === 'paused'
        ? { tone: 'neutral' as const, label: 'Paused' }
        : readiness.state === 'needs-attention'
          ? { tone: 'red' as const, label: 'Needs Attention' }
          : { tone: 'orange' as const, label: 'Needs Assets' };

  const categoryMasterSpecs = Array.isArray(product.category?.masterSpecsJson)
    ? product.category.masterSpecsJson
    : [];

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />

      {isDirty && canEdit && (
        <div
          role="status"
          className="sticky top-3 z-30 bg-[#000000] text-white rounded-xl px-4 py-2.5 shadow-lg flex flex-wrap items-center justify-between gap-3"
        >
          <span className="text-[12.5px] font-semibold">
            Unsaved edits on {product.name}. Save changes to update storefront &amp; variant matrix.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={discardChanges}
              className="h-8 px-3 rounded-lg border border-white/25 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-white/10"
            >
              <RotateCcw size={12} />
              <span>Discard</span>
            </button>
            <button
              type="button"
              onClick={() => saveProductFields()}
              className="h-8 px-3.5 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-bold cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/d2c/products"
            prefetch={true}
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#6B7280] hover:text-[#000000]"
          >
            <ArrowLeft size={14} />
            <span>Back to D2C Products</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-bold text-[#000000]">{product.name}</h1>
            <StatusBadge tone={stateBadge.tone} label={stateBadge.label} />
          </div>
          <p className="text-[12px] text-[#6B7280]">
            {product.slug} · {product.category?.name} · HSN {hsnCode} · Starting {startingPriceLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEdit && (
            <button
              type="button"
              onClick={() => saveProductFields({ isPaused: !product.isPaused })}
              className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {product.isPaused ? <Play size={14} /> : <Pause size={14} />}
              <span>{product.isPaused ? 'Resume on Site' : 'Pause Product'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCustomerPreview}
            className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye size={14} />
            <span>Preview as Customer</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => saveProductFields()}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold cursor-pointer"
            >
              Save Changes
            </button>
          )}
        </div>
      </div>

      {/* Slim 1-Line Readiness Strip (click any check to jump directly to its step) */}
      <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#333333] mr-1">
            Readiness ({readiness.checks.filter((c) => c.ok).length}/6):
          </span>
          {readiness.checks.map((ck) => {
            const targetTab: EditorTab =
              ck.id === 'shades' || ck.id === 'sizes'
                ? 'specs'
                : ck.id === 'variants' || ck.id === 'main'
                  ? 'variants'
                  : 'copy';
            return (
              <button
                key={ck.id}
                type="button"
                title={ck.why}
                onClick={() => setTab(targetTab)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                  ck.ok
                    ? 'bg-[#EAF9F0] text-[#1E8449] border-[#BBF7D0]'
                    : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] hover:border-[#B91C1C]'
                }`}
              >
                {ck.ok ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                <span>{ck.label}</span>
              </button>
            );
          })}
        </div>
        {canEdit && readiness.checks.some((c) => !c.ok && (c.id === 'text' || c.id === 'alt')) && (
          <button
            type="button"
            onClick={handleAutoFillCopy}
            className="h-7 px-3 rounded-lg bg-[#000000] text-white text-[11px] font-semibold cursor-pointer"
          >
            Auto-Fill Copy &amp; Alt Text
          </button>
        )}
      </div>

      {/* 5 Tabs (Black Active) */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['specs', '1. Specifications & Shades'],
            ['variants', `2. Variants & Pricing (${(product.variants || []).filter((v: any) => v.isActive !== false).length})`],
            ['options', '3. Custom Options'],
            ['media', `4. Lifestyle Media (${product.media?.length || 0})`],
            ['copy', '5. Website Text & SEO'],
          ] as Array<[EditorTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-full text-[12.5px] font-semibold border transition-colors cursor-pointer ${
              tab === id
                ? 'bg-[#000000] text-white border-[#000000]'
                : 'bg-white text-[#333333] border-[#D8D3CB] hover:border-[#000000]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'specs' && (
        <ProductSpecsTab
          name={name}
          setName={setName}
          tagline={tagline}
          setTagline={setTagline}
          hsnCode={hsnCode}
          setHsnCode={setHsnCode}
          leadTimeText={leadTimeText}
          setLeadTimeText={setLeadTimeText}
          warrantyText={warrantyText}
          setWarrantyText={setWarrantyText}
          masterProductId={masterProductId}
          setMasterProductId={setMasterProductId}
          masterProducts={masterProducts}
          isBestseller={isBestseller}
          setIsBestseller={setIsBestseller}
          allowExtendedBooks={allowExtendedBooks}
          setAllowExtendedBooks={setAllowExtendedBooks}
          ownFabricSend={ownFabricSend}
          setOwnFabricSend={setOwnFabricSend}
          ownFabricCollect={ownFabricCollect}
          setOwnFabricCollect={setOwnFabricCollect}
          sizes={sizes}
          setSizes={setSizes}
          offeredShadeCodes={offeredShadeCodes}
          setOfferedShadeCodes={setOfferedShadeCodes}
          books={books}
          shades={shades}
          categoryMasterSpecs={categoryMasterSpecs}
          specsValues={specsValues}
          setSpecsValues={setSpecsValues}
          hiddenSpecs={hiddenSpecs}
          setHiddenSpecs={setHiddenSpecs}
          extraSpecs={extraSpecs}
          setExtraSpecs={setExtraSpecs}
        />
      )}

      {tab === 'variants' && (
        <ProductVariantsTab
          variants={product.variants || []}
          sizes={sizes}
          books={books}
          shades={shades}
          erpVariants={erpVariants}
          linkedMasterSummary={linkedMasterSummary}
          mainVariantKey={mainVariantKey}
          setMainVariantKey={setMainVariantKey}
          currentUserId={currentUserId}
          canEdit={canEdit}
          canApprove={canApprove}
          priceEdits={priceEdits}
          setPriceEdits={setPriceEdits}
          onSaveVariant={saveVariantPrice}
          onBulkPrice={handleBulkPrice}
          onVerifyVariants={verifyVariants}
          onUploadCutout={handleUploadVariantCutout}
          onBulkUploadCutouts={handleBulkUploadCutouts}
        />
      )}

      {tab === 'options' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-bold text-[#000000]">Made-to-Order Option Groups</h2>
              <p className="text-[12px] text-[#6B7280]">
                Configure frame finishes, secondary fabrics, weave styles, or cushion profiles specific to this product.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setExtraOptions((prev) => [
                  ...prev,
                  {
                    id: `opt-${prev.length + 1}`,
                    label: 'Frame Finish',
                    kind: 'values',
                    defaultCode: 'NATURAL-TEAK',
                    values: [
                      { code: 'NATURAL-TEAK', name: 'Natural Teak', hex: '#9c744c', priceDeltaPaise: 0 },
                    ],
                  },
                ])
              }
              className="h-9 px-3.5 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Option Group</span>
            </button>
          </div>
          {extraOptions.length === 0 ? (
            <p className="text-[13px] text-[#6B7280] py-6 text-center">
              No product-specific option groups configured yet. Uses category defaults.
            </p>
          ) : (
            <div className="space-y-3">
              {extraOptions.map((opt, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      className="h-9 px-3 rounded border border-[#D8D3CB] bg-white text-[13px] font-semibold flex-1 min-w-[180px]"
                      value={opt.label}
                      onChange={(e) =>
                        setExtraOptions((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                        )
                      }
                    />
                    <select
                      value={opt.kind || 'values'}
                      onChange={(e) => {
                        const kind = e.target.value as 'values' | 'fabric';
                        setExtraOptions((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? kind === 'fabric'
                                ? { ...x, kind, codes: x.codes || shades.slice(0, 3).map((s: any) => s.code), defaultCode: x.defaultCode || shades[0]?.code || '' }
                                : { ...x, kind, values: x.values || [{ code: 'STD', name: 'Standard', hex: '#8a8178', priceDeltaPaise: 0 }], defaultCode: 'STD' }
                              : x
                          )
                        );
                      }}
                      className="h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12px]"
                    >
                      <option value="values">Custom Values</option>
                      <option value="fabric">Fabric from Shade Card</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setExtraOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#E74C3C] text-[12px] font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  {opt.kind === 'fabric' ? (
                    <div className="text-[12px] text-[#6B7280] space-y-2">
                      <div>Offered fabric codes (comma-separated):</div>
                      <input
                        type="text"
                        value={(opt.codes || []).join(', ')}
                        onChange={(e) =>
                          setExtraOptions((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    codes: e.target.value
                                      .split(',')
                                      .map((s) => s.trim().toUpperCase())
                                      .filter(Boolean),
                                  }
                                : x
                            )
                          )
                        }
                        placeholder="NOVEL-07, ALTRA-02"
                        className="w-full h-9 px-3 rounded border border-[#D8D3CB] bg-white text-[12px] font-mono"
                      />
                    </div>
                  ) : (
                    <div className="text-[12px] text-[#6B7280]">
                      {(opt.values || [])
                        .map((v: any) => `${v.name} (+${formatRupeesFromPaise(v.priceDeltaPaise || 0)})`)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'media' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold text-[#000000]">Lifestyle &amp; Craft Media</h2>
              <p className="text-[12px] text-[#6B7280]">
                Dual-person approval: uploaded media becomes visible on /showcase once another staff member approves it.
              </p>
            </div>
            {canEdit && (
              <label className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload size={14} />
                <span>Upload Room Photo</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadLifestyle(f, 'room');
                  }}
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(product.media || []).map((m: any) => (
              <div key={m.id} className="border border-[#E5DFD3] rounded-xl overflow-hidden bg-[#FAF8F5]">
                <div className="aspect-[16/10] bg-white">
                  <img src={m.url} alt={m.altText} className="w-full h-full object-cover" />
                </div>
                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold uppercase text-[#333333]">{m.kind}</span>
                    <StatusBadge
                      tone={m.approved ? 'green' : 'orange'}
                      label={m.approved ? 'Approved' : 'Pending Check'}
                    />
                  </div>
                  <p className="text-[11.5px] text-[#6B7280] truncate">{m.altText}</p>
                  {canApprove && (
                    <button
                      type="button"
                      onClick={() => handleMediaApprove(m.id, !m.approved)}
                      className="w-full h-8 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12px] font-semibold cursor-pointer"
                    >
                      {m.approved ? 'Revoke Approval' : 'Approve for /showcase'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'copy' && (
        <ProductTextTab
          slug={product.slug}
          productName={name}
          startingPriceLabel={startingPriceLabel}
          seoTitle={seoTitle}
          setSeoTitle={setSeoTitle}
          seoDescription={seoDescription}
          setSeoDescription={setSeoDescription}
          intro={intro}
          setIntro={setIntro}
          paragraphsText={paragraphsText}
          setParagraphsText={setParagraphsText}
          highlightsText={highlightsText}
          setHighlightsText={setHighlightsText}
          faqs={faqs}
          setFaqs={setFaqs}
          offeredShadeCodes={offeredShadeCodes}
          altTexts={altTexts}
          setAltTexts={setAltTexts}
        />
      )}

      {/* Guided Step Navigation Bar */}
      <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={tab === 'specs'}
          onClick={() => {
            const order: EditorTab[] = ['specs', 'variants', 'options', 'media', 'copy'];
            const idx = order.indexOf(tab);
            if (idx > 0) setTab(order[idx - 1]);
          }}
          className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white disabled:opacity-40 text-[12.5px] font-semibold cursor-pointer"
        >
          ← Previous Step
        </button>

        <div className="flex items-center gap-2">
          {canEdit && tab !== 'copy' && (
            <button
              type="button"
              onClick={async () => {
                if (isDirty) await saveProductFields();
                const order: EditorTab[] = ['specs', 'variants', 'options', 'media', 'copy'];
                const idx = order.indexOf(tab);
                if (idx >= 0 && idx < order.length - 1) setTab(order[idx + 1]);
              }}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12.5px] font-semibold cursor-pointer"
            >
              {isDirty ? 'Save & Continue →' : 'Continue →'}
            </button>
          )}
          {canEdit && tab === 'copy' && (
            <button
              type="button"
              onClick={() => saveProductFields()}
              className="h-9 px-4 rounded-lg bg-[#27AE60] hover:bg-[#219150] text-white text-[12.5px] font-semibold cursor-pointer"
            >
              Save Final Copy &amp; Check Live Status
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
