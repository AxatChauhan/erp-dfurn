'use client';

import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, ImagePlus, Loader2, PauseCircle, PlayCircle, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatRupeesFromPaise } from '@/lib/d2c/format';
import { computeSellingInr, resolveCategoryMetaDefaults, type FabricBookLight } from '@/lib/d2c/product-defaults';
import { D2cStageInfoButton, type GuideStageIndex } from '@/components/d2c-admin/D2cStorefrontPlacementGuide';

export default function MobileProductsClient({
  initialD2c,
  initialMaster,
  categories = [],
  books = [],
  isSuperAdmin = false,
  canCatalog,
  canApprovePrice,
}: {
  initialD2c: any[];
  initialMaster: any[];
  categories?: Array<{ id: string; slug: string; name: string; hsnCode?: string; masterSpecsJson?: unknown }>;
  books?: FabricBookLight[];
  isSuperAdmin?: boolean;
  canCatalog: boolean;
  canApprovePrice: boolean;
}) {
  const [tab, setTab] = useState<'d2c' | 'master'>('d2c');
  const [d2cList, setD2cList] = useState(initialD2c);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selected, setSelected] = useState<any | null>(null);
  const [editVariant, setEditVariant] = useState<{ slug: string; variant: any; mrpInr: string; discountPct: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Mobile 4-step D2C creator
  const [createOpen, setCreateOpen] = useState(false);
  const [wStep, setWStep] = useState<1 | 2 | 3 | 4>(1);
  const [wName, setWName] = useState('');
  const [wTagline, setWTagline] = useState('');
  const [wCatId, setWCatId] = useState(categories[0]?.id || '');
  const [wSizes, setWSizes] = useState<Array<{ code: string; label: string; lMm: number; bMm: number; hMm: number; fabricMeters: number }>>([]);
  const [wShades, setWShades] = useState<string[]>([]);
  const [wMrp, setWMrp] = useState('');
  const [wDisc, setWDisc] = useState('15');
  const [wCutout, setWCutout] = useState<File | null>(null);
  const [wRoom, setWRoom] = useState<File | null>(null);

  useEffect(() => {
    const cat = categories.find((c) => c.id === wCatId) ?? categories[0];
    if (!cat) return;
    const def = resolveCategoryMetaDefaults({
      categorySlug: cat.slug,
      categoryName: cat.name,
      hsnCode: cat.hsnCode,
      masterSpecsJson: cat.masterSpecsJson,
    });
    if (wSizes.length === 0 && def.sizeTemplates.length > 0) {
      setWSizes([def.sizeTemplates[0]]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wCatId, categories]);

  const reloadD2c = async (slug?: string) => {
    const res = await fetch('/api/d2c-admin/products', { cache: 'no-store' });
    const d = await res.json();
    if (d.ok && Array.isArray(d.products)) setD2cList(d.products);
    if (slug) {
      const detRes = await fetch(`/api/d2c-admin/products/${encodeURIComponent(slug)}`, { cache: 'no-store' });
      const det = await detRes.json();
      if (det.ok && det.product) setSelected(det.product);
    }
  };

  const filteredD2c = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return d2cList.filter((p) => !q || `${p.name} ${p.slug} ${p.category?.name || ''}`.toLowerCase().includes(q));
  }, [d2cList, deferredSearch]);

  const filteredMaster = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return initialMaster.filter((p) => !q || `${p.name} ${p.code} ${p.category?.name || ''}`.toLowerCase().includes(q));
  }, [initialMaster, deferredSearch]);

  const togglePause = async (p: any) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${encodeURIComponent(p.slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPaused: !p.isPaused }),
      });
      if (res.ok) {
        toast.success(p.isPaused ? `${p.name} is now Live.` : `${p.name} paused.`);
        await reloadD2c(selected?.slug === p.slug ? p.slug : undefined);
      }
    } finally {
      setBusy(false);
    }
  };

  const saveVariantPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editVariant) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${encodeURIComponent(editVariant.slug)}/variants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sizeCode: editVariant.variant.sizeCode,
          shadeCode: editVariant.variant.shadeCode,
          isOwnFabric: editVariant.variant.isOwnFabric,
          mrpInr: Number(editVariant.mrpInr),
          discountPct: Number(editVariant.discountPct || 0),
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not update variant price.');
      else {
        toast.success('Price saved (pending maker-checker verification).');
        setEditVariant(null);
        await reloadD2c(editVariant.slug);
      }
    } finally {
      setBusy(false);
    }
  };

  const verifyPendingPrices = async (p: any) => {
    const pendingKeys = (p.variants || [])
      .filter((v: any) => v.mrpPaise > 0 && (!v.checkedById || v.checkedMrpPaise !== v.mrpPaise))
      .map((v: any) => v.variantKey);
    if (pendingKeys.length === 0) {
      toast.info('All variants with MRP are already verified.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${encodeURIComponent(p.slug)}/variants`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantKeys: pendingKeys }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not verify prices.');
      else {
        toast.success(`Verified ${d.verifiedIds?.length || 0} variant prices.`);
        await reloadD2c(p.slug);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {busy && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center text-white">
          <Loader2 className="w-7 h-7 animate-spin text-[#FF7700]" />
        </div>
      )}

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => setTab('d2c')}
          className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer ${
            tab === 'd2c' ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          D2C Products ({d2cList.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('master')}
          className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer ${
            tab === 'master' ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          Master ERP ({initialMaster.length})
        </button>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product name, SKU, category..."
            className="w-full pl-9 pr-4 py-2.5 bg-white rounded-2xl border border-gray-200 text-xs"
          />
        </div>
        {canCatalog && categories.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setWStep(1);
              setCreateOpen(true);
            }}
            className="px-3.5 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New
          </button>
        )}
      </div>

      {tab === 'd2c' ? (
        <div className="space-y-2">
          {filteredD2c.map((p) => {
            const unverified = (p.variants || []).filter((v: any) => !v.checkedById || v.checkedMrpPaise !== v.mrpPaise).length;
            return (
              <div
                key={p.id}
                onClick={() => setSelected(p)}
                className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-gray-500">{p.category?.name || 'D2C'} · {(p.variants || []).length} variants</div>
                  <div className="text-sm font-bold text-black truncate">{p.name}</div>
                  {unverified > 0 && (
                    <div className="text-[11px] font-semibold text-[#FF7700]">{unverified} variants need price check</div>
                  )}
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                  p.isPaused ? 'bg-gray-100 text-gray-600 border-gray-200' : 'bg-emerald-50 text-[#27AE60] border-emerald-200'
                }`}>
                  {p.isPaused ? 'Paused' : 'Live'}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredMaster.map((m) => {
            const dim = m.nakedDimensions;
            return (
              <div key={m.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 space-y-1">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="text-sm font-bold text-black">{m.name}</div>
                    <div className="text-[11px] font-mono text-gray-500">{m.code} · {m.category?.name || ''}</div>
                  </div>
                  <div className="text-xs font-bold text-black">
                    {m.baseSellingRate ? `₹${Math.round(m.baseSellingRate).toLocaleString('en-IN')}` : '–'}
                  </div>
                </div>
                {dim && (
                  <div className="text-[11px] text-gray-500">
                    L {dim.l || 0} × B {dim.w || 0} × H {dim.h || 0} mm · {m._count?.variants || 0} variants
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setSelected(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-gray-100 pb-2">
              <div>
                <h3 className="text-base font-bold text-black">{selected.name}</h3>
                <div className="text-[11px] font-mono text-gray-500">{selected.slug}</div>
              </div>
              <button type="button" onClick={() => setSelected(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="flex gap-2">
              {canCatalog && (
                <button
                  type="button"
                  onClick={() => togglePause(selected)}
                  className="flex-1 py-2.5 rounded-xl bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  {selected.isPaused ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
                  {selected.isPaused ? 'Go Live' : 'Pause'}
                </button>
              )}
              {canApprovePrice && (
                <button
                  type="button"
                  onClick={() => verifyPendingPrices(selected)}
                  className="flex-1 py-2.5 rounded-xl bg-[#27AE60] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> Verify Prices
                </button>
              )}
            </div>

            <div className="divide-y divide-gray-100 text-xs max-h-72 overflow-y-auto">
              {(selected.variants || []).map((v: any) => {
                const verified = v.checkedById && v.checkedMrpPaise === v.mrpPaise;
                return (
                  <div key={v.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-black">{v.sizeLabel} · {v.shadeName}</div>
                      <div className="text-[11px] text-gray-500">{v.sku}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-black">
                        {v.mrpPaise ? formatRupeesFromPaise(v.mrpPaise) : '–'}
                      </div>
                      <div className={`text-[10px] font-bold ${verified ? 'text-[#27AE60]' : 'text-[#FF7700]'}`}>
                        {verified ? 'Verified' : 'Needs Check'}
                      </div>
                      {canCatalog && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditVariant({
                              slug: selected.slug,
                              variant: v,
                              mrpInr: v.mrpPaise ? String(Math.round(v.mrpPaise / 100)) : '0',
                              discountPct: String(v.discountPct || 0),
                            })
                          }
                          className="text-[10px] font-bold underline text-black cursor-pointer"
                        >
                          Edit Price
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {editVariant && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setEditVariant(null)}>
          <form onSubmit={saveVariantPrice} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Edit Price · {editVariant.variant.sku}</h3>
              <button type="button" onClick={() => setEditVariant(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">MRP (₹)</label>
                <input type="number" value={editVariant.mrpInr} onChange={(e) => setEditVariant({ ...editVariant, mrpInr: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Discount (%)</label>
                <input type="number" min="0" max="90" value={editVariant.discountPct} onChange={(e) => setEditVariant({ ...editVariant, discountPct: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
              </div>
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Save Variant Price</button>
          </form>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <div>
                <h3 className="text-sm font-bold text-black">New D2C Product</h3>
                <div className="text-[10.5px] text-gray-500">Step {wStep} of 4 · Tap (i) for D2C page map</div>
              </div>
              <div className="flex items-center gap-1.5">
                <D2cStageInfoButton stage={(Math.min(4, wStep - 1)) as GuideStageIndex} compact />
                <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
              </div>
            </div>

            {wStep === 1 && (
              <div className="space-y-2.5">
                <input
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="Product Name *"
                  className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs"
                />
                <input
                  value={wTagline}
                  onChange={(e) => setWTagline(e.target.value)}
                  placeholder="Unique 1-line tagline for this piece *"
                  className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs"
                />
                <div className="flex flex-wrap gap-1.5">
                  {categories.slice(0, 8).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setWCatId(c.id)}
                      className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                        wCatId === c.id ? 'bg-black text-white' : 'bg-[#FAF8F5] text-gray-700 border border-gray-200'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!wName.trim() || !wTagline.trim()) { toast.error('Enter name and unique tagline.'); return; }
                    setWStep(2);
                  }}
                  className="w-full py-2.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                >
                  Next: Size &amp; Shades →
                </button>
              </div>
            )}

            {wStep === 2 && (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10.5px] font-bold text-gray-500 mb-1">
                    Size Name (e.g. 4-Seater, Queen)
                  </label>
                  <input
                    type="text"
                    value={wSizes[0]?.label || ''}
                    placeholder="e.g. 4-Seater"
                    onChange={(e) => {
                      const lbl = e.target.value;
                      const slug =
                        lbl.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 24) || 'custom';
                      setWSizes((p) => p.map((s, i) => (i === 0 ? { ...s, label: lbl, code: slug } : s)));
                    }}
                    className="w-full h-9 px-3 rounded-xl border border-gray-200 text-xs font-semibold"
                  />
                </div>
                <div className="text-[11px] font-bold text-black">
                  Dimensions (L {wSizes[0]?.lMm} × B {wSizes[0]?.bMm} × H {wSizes[0]?.hMm} mm)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" value={wSizes[0]?.lMm || 2100} onChange={(e) => setWSizes((p) => p.map((s, i) => i === 0 ? { ...s, lMm: Number(e.target.value) } : s))} placeholder="L mm" className="h-9 px-2 rounded-xl border border-gray-200 text-xs" />
                  <input type="number" value={wSizes[0]?.bMm || 950} onChange={(e) => setWSizes((p) => p.map((s, i) => i === 0 ? { ...s, bMm: Number(e.target.value) } : s))} placeholder="B mm" className="h-9 px-2 rounded-xl border border-gray-200 text-xs" />
                  <input type="number" value={wSizes[0]?.hMm || 780} onChange={(e) => setWSizes((p) => p.map((s, i) => i === 0 ? { ...s, hMm: Number(e.target.value) } : s))} placeholder="H mm" className="h-9 px-2 rounded-xl border border-gray-200 text-xs" />
                </div>
                <div className="text-[11px] font-bold text-gray-500">Starter Fabric Book Shades ({wShades.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {books.flatMap((b) => b.shades || []).slice(0, 9).map((sh) => {
                    const picked = wShades.includes(sh.code);
                    return (
                      <button
                        key={sh.code}
                        type="button"
                        onClick={() => setWShades((p) => picked ? p.filter((c) => c !== sh.code) : [...p, sh.code])}
                        className={`px-2 py-1 rounded-full text-[10.5px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                          picked ? 'bg-black text-white border-black' : 'bg-white border-gray-200'
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sh.hex || '#888' }} />
                        {sh.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setWStep(1)} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold cursor-pointer">← Back</button>
                  <button type="button" onClick={() => setWStep(3)} className="flex-1 py-2.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Next: Price &amp; Photos →</button>
                </div>
              </div>
            )}

            {wStep === 3 && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10.5px] font-bold text-gray-500">MRP (₹) *</label>
                    <input type="number" placeholder="e.g. 54000" value={wMrp} onChange={(e) => setWMrp(e.target.value)} className="w-full h-9 px-2.5 rounded-xl border border-gray-200 text-xs font-bold" />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold text-gray-500">Discount (% off MRP)</label>
                    <div className="relative">
                      <input type="number" value={wDisc} onChange={(e) => setWDisc(e.target.value)} className="w-full h-9 pl-2.5 pr-9 rounded-xl border border-gray-200 text-xs font-bold" />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500">% off</span>
                    </div>
                  </div>
                </div>
                {Number(wMrp) > 0 && (
                  <div className="text-[11px] font-semibold text-black">
                    Selling Price: ₹{computeSellingInr(Number(wMrp), Number(wDisc || 0)).toLocaleString('en-IN')} incl. GST
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <label className="py-2.5 px-3 rounded-xl bg-[#FAF8F5] border border-gray-200 text-[11px] font-bold text-center cursor-pointer">
                    <ImagePlus className="w-4 h-4 mx-auto mb-1 text-black" />
                    {wCutout ? 'Cutout Ready' : 'Cutout Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setWCutout(e.target.files?.[0] || null)} />
                  </label>
                  <label className="py-2.5 px-3 rounded-xl bg-[#FAF8F5] border border-gray-200 text-[11px] font-bold text-center cursor-pointer">
                    <ImagePlus className="w-4 h-4 mx-auto mb-1 text-[#FF7700]" />
                    {wRoom ? 'Room Photo Ready' : 'Room Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setWRoom(e.target.files?.[0] || null)} />
                  </label>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setWStep(2)} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold cursor-pointer">← Back</button>
                  <button type="button" onClick={() => { if (!(Number(wMrp) > 0)) { toast.error('Enter MRP (₹).'); return; } setWStep(4); }} className="flex-1 py-2.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Next: Review →</button>
                </div>
              </div>
            )}

            {wStep === 4 && (
              <div className="space-y-3">
                <div className="bg-[#FAF8F5] rounded-2xl p-3 border border-gray-200 text-xs space-y-1">
                  <div className="font-bold text-black">{wName}</div>
                  <div className="text-[11px] text-gray-600">{wTagline}</div>
                  <div>{wSizes[0]?.label} · {wShades.length} Fabric Shades · MRP ₹{Number(wMrp).toLocaleString('en-IN')} ({wDisc}% off)</div>
                  <div className="text-[11px] text-gray-600 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-[#27AE60]" /> Complete SEO &amp; specs on desktop or edit anytime
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setWStep(3)} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold cursor-pointer">← Back</button>
                  <button
                    type="button"
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await fetch('/api/d2c-admin/products', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            name: wName.trim(),
                            tagline: wTagline.trim(),
                            categoryId: wCatId,
                            sizes: wSizes,
                            offeredShadeCodes: wShades,
                            baseMrpInr: Number(wMrp),
                            discountPct: Number(wDisc),
                            autoVerify: isSuperAdmin,
                          }),
                        });
                        const d = await res.json();
                        if (!res.ok) { toast.error(d.error || 'Could not create.'); return; }
                        const slug = d.product.slug;
                        if (wCutout && d.starterVariantKey) {
                          const fd = new FormData();
                          fd.append('target', 'variant');
                          fd.append('variantKey', d.starterVariantKey);
                          fd.append('file', wCutout);
                          await fetch(`/api/d2c-admin/products/${encodeURIComponent(slug)}/media`, { method: 'POST', body: fd });
                        }
                        if (wRoom) {
                          const fd = new FormData();
                          fd.append('target', 'lifestyle');
                          fd.append('kind', 'room');
                          fd.append('altText', `${wName.trim()} room view`);
                          fd.append('file', wRoom);
                          const rmRes = await fetch(`/api/d2c-admin/products/${encodeURIComponent(slug)}/media`, { method: 'POST', body: fd });
                          const rmJson = await rmRes.json().catch(() => null);
                          if (rmRes.ok && rmJson?.asset?.id && isSuperAdmin) {
                            await fetch(`/api/d2c-admin/products/${encodeURIComponent(slug)}/media`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ mediaId: rmJson.asset.id, approve: true }),
                            });
                          }
                        }
                        toast.success(`Created ${d.product.name}`);
                        setCreateOpen(false);
                        setWName('');
                        setWCutout(null);
                        setWRoom(null);
                        await reloadD2c();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer"
                  >
                    Create Product
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
