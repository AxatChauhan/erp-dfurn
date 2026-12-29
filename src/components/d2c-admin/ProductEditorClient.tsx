'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, AlertCircle, Upload, ShieldCheck, Trash2, Plus, Pause, Play } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  PillToggle,
  StatusBadge,
  formatRupeesFromPaise,
} from './AdminUIPrimitives';
import type { ProductReadinessReport } from '@/lib/d2c/readiness';
import { isVariantPriceVerified } from '@/lib/d2c/pricing-engine';

interface ProductEditorProps {
  initialProduct: any;
  initialReadiness: ProductReadinessReport;
  books: any[];
  shades: any[];
  masterProducts?: Array<{ id: string; code: string; name: string }>;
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

  // Local editable fields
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

  const [sizes, setSizes] = useState<Array<{ code: string; label: string; lMm: number; bMm: number; hMm: number }>>(
    Array.isArray(product.sizesJson) ? product.sizesJson : []
  );
  const [offeredShadeCodes, setOfferedShadeCodes] = useState<string[]>(product.offeredShadeCodes || []);
  const [extraOptions, setExtraOptions] = useState<any[]>(
    Array.isArray(product.extraOptionsJson) ? product.extraOptionsJson : []
  );
  const [mainVariantKey, setMainVariantKey] = useState<string>(product.mainVariantKey || '');

  // Copy & SEO
  const [intro, setIntro] = useState<string>(product.intro || '');
  const [paragraphsText, setParagraphsText] = useState<string>(
    (product.descriptionParagraphs || []).join('\n\n')
  );
  const [highlightsText, setHighlightsText] = useState<string>((product.highlights || []).join('\n'));
  const [seoTitle, setSeoTitle] = useState<string>(product.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState<string>(product.seoDescription || '');
  const [altTexts, setAltTexts] = useState<Record<string, string>>(
    (product.altTextsJson && typeof product.altTextsJson === 'object' ? product.altTextsJson : {}) as Record<
      string,
      string
    >
  );

  // Variant inline edit state
  const [priceEdits, setPriceEdits] = useState<Record<string, { mrpInr: string; discountPct: string }>>({});

  const shadeMap = useMemo(() => new Map(shades.map((s) => [s.code, s])), [shades]);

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
      toast.success('Saved to /showcase.');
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
          mrpInr: Number(edit.mrpInr),
          discountPct: Number(edit.discountPct),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save variant price.');
        return;
      }
      toast.success(`Saved ${variant.variantKey}. Ready for maker-checker verify.`);
      await reloadProduct();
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
      const res = await fetch(`/api/d2c-admin/products/${product.slug}/variants`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Upload failed.');
        return;
      }
      toast.success('Uploaded variant cutout.');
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

  const pendingToVerifyKeys = useMemo(
    () =>
      (product.variants || [])
        .filter((v: any) => v.mrpPaise > 0 && !isVariantPriceVerified(v) && v.typedById !== currentUserId)
        .map((v: any) => v.variantKey),
    [product.variants, currentUserId]
  );

  const stateBadge =
    readiness.state === 'live'
      ? { tone: 'green' as const, label: 'Live on /showcase' }
      : readiness.state === 'paused'
        ? { tone: 'neutral' as const, label: 'Paused' }
        : readiness.state === 'needs-attention'
          ? { tone: 'red' as const, label: 'Needs Attention' }
          : { tone: 'orange' as const, label: 'Needs Assets' };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />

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
            {product.slug} · {product.category?.name} · HSN {hsnCode}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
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
          <Link
            href={`/showcase/products/${product.slug}`}
            target="_blank"
            className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12.5px] font-semibold inline-flex items-center"
          >
            Open Live Page
          </Link>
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

      {/* 6-Check Readiness Bar */}
      <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-4">
        <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#333333] mb-2.5">
          6-Point Storefront Readiness Gate
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {readiness.checks.map((ck) => (
            <div
              key={ck.id}
              className="bg-white border border-[#E5DFD3] rounded-lg px-3 py-2 flex items-start gap-2.5"
            >
              {ck.ok ? (
                <CheckCircle2 size={16} className="text-[#27AE60] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={16} className="text-[#E74C3C] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[#000000]">{ck.label}</div>
                <div className="text-[11.5px] text-[#6B7280]">{ck.why}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5 Tabs (Black Active) */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['specs', '1. Sizes & Specifications'],
            ['options', '2. Custom Options'],
            ['variants', `3. Variants & Pricing (${product.variants?.length || 0})`],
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

      {/* TAB 1: SPECS & SIZES */}
      {tab === 'specs' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">HSN Code</label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Lead Time Text</label>
              <input
                type="text"
                value={leadTimeText}
                onChange={(e) => setLeadTimeText(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            {masterProducts.length > 0 && (
              <div className="md:col-span-3">
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                  Linked ERP Master Product
                </label>
                <select
                  value={masterProductId}
                  onChange={(e) => setMasterProductId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px] bg-white"
                >
                  <option value="">Not linked to ERP Master Product</option>
                  {masterProducts.map((mp) => (
                    <option key={mp.id} value={mp.id}>
                      {mp.code} · {mp.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div>
              <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Featured Bestseller</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={isBestseller}
                onChange={setIsBestseller}
              />
            </div>
            <div>
              <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Extended Fabric Books</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Enabled' },
                  { value: 'no', label: 'Curated Only' },
                ]}
                value={allowExtendedBooks}
                onChange={setAllowExtendedBooks}
              />
            </div>
            <div>
              <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Own Fabric (Send)</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={ownFabricSend}
                onChange={setOwnFabricSend}
              />
            </div>
            <div>
              <span className="block text-[12px] font-semibold text-[#333333] mb-1.5">Own Fabric (Collect)</span>
              <PillToggle
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                value={ownFabricCollect}
                onChange={setOwnFabricCollect}
              />
            </div>
          </div>

          {/* Sizes Matrix (L x B x H mm) */}
          <div className="space-y-3 pt-2 border-t border-[#E5DFD3]">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#000000]">Sizes &amp; Dimensions (L × B × H mm)</h2>
              <button
                type="button"
                onClick={() =>
                  setSizes((prev) => [
                    ...prev,
                    { code: `sz-${prev.length + 1}`, label: 'New Size', lMm: 1800, bMm: 900, hMm: 750 },
                  ])
                }
                className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Size</span>
              </button>
            </div>
            <div className="space-y-2">
              {sizes.map((sz, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#FAF8F5] p-2.5 rounded-lg">
                  <input
                    className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                    value={sz.code}
                    placeholder="Code (e.g. 3s)"
                    onChange={(e) =>
                      setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, code: e.target.value } : x)))
                    }
                  />
                  <input
                    className="col-span-3 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                    value={sz.label}
                    placeholder="Label"
                    onChange={(e) =>
                      setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                    }
                  />
                  <input
                    type="number"
                    className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                    value={sz.lMm}
                    aria-label="L mm"
                    onChange={(e) =>
                      setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, lMm: Number(e.target.value) } : x)))
                    }
                  />
                  <input
                    type="number"
                    className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                    value={sz.bMm}
                    aria-label="B mm"
                    onChange={(e) =>
                      setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, bMm: Number(e.target.value) } : x)))
                    }
                  />
                  <input
                    type="number"
                    className="col-span-2 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                    value={sz.hMm}
                    aria-label="H mm"
                    onChange={(e) =>
                      setSizes((prev) => prev.map((x, i) => (i === idx ? { ...x, hMm: Number(e.target.value) } : x)))
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setSizes((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 h-9 flex items-center justify-center text-[#E74C3C] cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Offered Studio Shades */}
          <div className="space-y-2 pt-2 border-t border-[#E5DFD3]">
            <h2 className="text-[15px] font-bold text-[#000000]">
              Offered Shades ({offeredShadeCodes.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {offeredShadeCodes.map((code) => {
                const sh = shadeMap.get(code);
                return (
                  <span
                    key={code}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#D8D3CB] text-[12px]"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: sh?.hex || '#888' }}
                    />
                    <span className="font-semibold">{sh?.name || code}</span>
                    <span className="text-[#6B7280]">{code}</span>
                    <button
                      type="button"
                      onClick={() => setOfferedShadeCodes((prev) => prev.filter((c) => c !== code))}
                      className="text-[#E74C3C] font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
            <div className="pt-2">
              <select
                value=""
                onChange={(e) => {
                  const code = e.target.value;
                  if (code && !offeredShadeCodes.includes(code)) {
                    setOfferedShadeCodes((prev) => [...prev, code]);
                  }
                }}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[12.5px] bg-white"
              >
                <option value="">+ Add shade from Master Books...</option>
                {books.flatMap((b) =>
                  (b.shades || [])
                    .filter((s: any) => !s.isHidden && !offeredShadeCodes.includes(s.code))
                    .map((s: any) => (
                      <option key={s.code} value={s.code}>
                        {b.code} · {s.name} ({s.code})
                      </option>
                    ))
                )}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CUSTOM OPTIONS */}
      {tab === 'options' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-bold text-[#000000]">Made-to-Order Option Groups</h2>
              <p className="text-[12px] text-[#6B7280]">
                Configure frame finishes, weave styles, or cushion profiles specific to this product.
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
                    values: [{ code: 'NATURAL-TEAK', name: 'Natural Teak', hex: '#9c744c', priceDeltaPaise: 0 }],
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
                  <div className="flex items-center gap-3">
                    <input
                      className="h-9 px-3 rounded border border-[#D8D3CB] bg-white text-[13px] font-semibold flex-1"
                      value={opt.label}
                      onChange={(e) =>
                        setExtraOptions((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                        )
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setExtraOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#E74C3C] text-[12px] font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="text-[12px] text-[#6B7280]">
                    {(opt.values || []).map((v: any) => `${v.name} (+${formatRupeesFromPaise(v.priceDeltaPaise || 0)})`).join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VARIANTS & MAKER-CHECKER PRICING */}
      {tab === 'variants' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-[12.5px] font-semibold text-[#333333]">
                Main Hero Photo Variant:
              </label>
              <select
                value={mainVariantKey}
                onChange={(e) => setMainVariantKey(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[12.5px] bg-white"
              >
                <option value="">Select main variant...</option>
                {(product.variants || []).map((v: any) => (
                  <option key={v.variantKey} value={v.variantKey}>
                    {v.sizeLabel} · {v.shadeName} ({v.variantKey})
                  </option>
                ))}
              </select>
            </div>
            {canApprove && pendingToVerifyKeys.length > 0 && (
              <button
                type="button"
                onClick={() => verifyVariants(pendingToVerifyKeys)}
                className="h-9 px-4 rounded-lg bg-[#27AE60] hover:bg-[#219150] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck size={15} />
                <span>Verify {pendingToVerifyKeys.length} Pending Price(s)</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead>
                <tr className="bg-[#FAF8F5] border-y border-[#D8D3CB] text-[#6B7280] text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Photo</th>
                  <th className="py-2.5 px-3">Variant / SKU</th>
                  <th className="py-2.5 px-3">MRP (₹)</th>
                  <th className="py-2.5 px-3">Discount %</th>
                  <th className="py-2.5 px-3">Selling</th>
                  <th className="py-2.5 px-3">Checker Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {(product.variants || []).map((v: any) => {
                  const verified = isVariantPriceVerified(v);
                  const edit = priceEdits[v.variantKey] ?? {
                    mrpInr: v.mrpPaise ? String(Math.round(v.mrpPaise / 100)) : '',
                    discountPct: String(v.discountPct ?? 0),
                  };
                  return (
                    <tr key={v.id}>
                      <td className="py-2.5 px-3">
                        <label className="w-11 h-11 rounded border border-[#D8D3CB] bg-[#FAF8F5] flex items-center justify-center overflow-hidden cursor-pointer">
                          {v.cutoutImageUrl ? (
                            <img src={v.cutoutImageUrl} alt={v.variantKey} className="w-full h-full object-contain" />
                          ) : (
                            <Upload size={14} className="text-[#6B7280]" />
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadVariantCutout(v.variantKey, file);
                            }}
                          />
                        </label>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#000000]">
                          {v.sizeLabel} · {v.shadeName}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">{v.sku}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          value={edit.mrpInr}
                          onChange={(e) =>
                            setPriceEdits((prev) => ({
                              ...prev,
                              [v.variantKey]: { ...edit, mrpInr: e.target.value },
                            }))
                          }
                          className="w-24 h-8 px-2 rounded border border-[#D8D3CB] text-[12.5px]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          max={90}
                          value={edit.discountPct}
                          onChange={(e) =>
                            setPriceEdits((prev) => ({
                              ...prev,
                              [v.variantKey]: { ...edit, discountPct: e.target.value },
                            }))
                          }
                          className="w-16 h-8 px-2 rounded border border-[#D8D3CB] text-[12.5px]"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#000000]">
                        {formatRupeesFromPaise(v.sellingPaise)}
                      </td>
                      <td className="py-2.5 px-3">
                        {verified ? (
                          <StatusBadge tone="green" label={`Verified · ${v.checkedByName || 'Checker'}`} />
                        ) : (
                          <StatusBadge tone="orange" label="Needs Check" />
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1.5">
                        {priceEdits[v.variantKey] && canEdit && (
                          <button
                            type="button"
                            onClick={() => saveVariantPrice(v)}
                            className="h-7 px-2.5 rounded bg-[#000000] text-white text-[11.5px] font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                        )}
                        {!verified && canApprove && v.mrpPaise > 0 && (
                          <button
                            type="button"
                            onClick={() => verifyVariants([v.variantKey])}
                            className="h-7 px-2.5 rounded bg-[#27AE60] text-white text-[11.5px] font-semibold cursor-pointer"
                          >
                            Verify
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: LIFESTYLE MEDIA & DUAL-PERSON APPROVAL */}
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

      {/* TAB 5: COPY & SEO */}
      {tab === 'copy' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                SEO Title ({seoTitle.length}/50 chars)
              </label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                SEO Description ({seoDescription.length}/160 chars, min 120)
              </label>
              <input
                type="text"
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#333333] mb-1">Intro Summary</label>
            <textarea
              rows={2}
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                Description Paragraphs (blank line between paragraphs)
              </label>
              <textarea
                rows={5}
                value={paragraphsText}
                onChange={(e) => setParagraphsText(e.target.value)}
                className="w-full p-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">
                Highlights (3 to 5 lines, one per line)
              </label>
              <textarea
                rows={5}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                className="w-full p-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#E5DFD3] space-y-2">
            <h3 className="text-[13px] font-bold text-[#000000]">Shade Image Alt Texts</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {offeredShadeCodes.map((code) => {
                const key = code.toLowerCase();
                return (
                  <div key={code} className="flex items-center gap-2">
                    <span className="text-[11.5px] font-semibold text-[#6B7280] w-28 shrink-0">{code}</span>
                    <input
                      type="text"
                      value={altTexts[key] || ''}
                      onChange={(e) => setAltTexts((prev) => ({ ...prev, [key]: e.target.value }))}
                      placeholder={`Alt text for ${code}`}
                      className="flex-1 h-9 px-3 rounded-lg border border-[#D8D3CB] text-[12.5px]"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
