'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Plus, Search, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle, StatusBadge, formatRupeesFromPaise, type TriTone } from './AdminUIPrimitives';
import type { FabricBookLight } from '@/lib/d2c/product-defaults';
import type { WizardCategoryOption, WizardMasterProductOption } from './CreateProductWizardModal';

const CreateProductWizardModal = dynamic(() => import('./CreateProductWizardModal'), { ssr: false });

export interface AdminProductRow {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  categorySlug: string;
  categoryName: string;
  isPaused: boolean;
  isBestseller: boolean;
  readinessState: 'off' | 'needs-assets' | 'live' | 'paused' | 'needs-attention';
  variantCount: number;
  mediaCount: number;
  startingPaise: number | null;
  mainImage: string | null;
}

export interface AdminSpaceRow {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  categories: Array<{
    id: string;
    slug: string;
    name: string;
    hsnCode: string;
    masterSpecsJson?: unknown;
    isActive: boolean;
    showComingSoon: boolean;
    _count: { products: number };
  }>;
}

const STATE_TONE: Record<AdminProductRow['readinessState'], { tone: TriTone; label: string }> = {
  live: { tone: 'green', label: 'Live' },
  'needs-assets': { tone: 'orange', label: 'Needs Assets' },
  'needs-attention': { tone: 'red', label: 'Needs Attention' },
  paused: { tone: 'neutral', label: 'Paused' },
  off: { tone: 'neutral', label: 'Off' },
};

export default function ProductListClient({
  initialProducts,
  initialSpaces,
  books = [],
  masterProducts,
  canEdit,
  isSuperAdmin = false,
}: {
  initialProducts: AdminProductRow[];
  initialSpaces: AdminSpaceRow[];
  books?: FabricBookLight[];
  masterProducts: WizardMasterProductOption[];
  canEdit: boolean;
  canApprove?: boolean;
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [spaces, setSpaces] = useState(initialSpaces);
  const [selectedCatSlug, setSelectedCatSlug] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<'all' | 'live' | 'attention' | 'paused'>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const flatCategories = useMemo<WizardCategoryOption[]>(
    () =>
      spaces.flatMap((sp) =>
        sp.categories.map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          spaceName: sp.name,
          hsnCode: c.hsnCode,
          masterSpecsJson: c.masterSpecsJson,
        }))
      ),
    [spaces]
  );

  const selectedCategoryObj = useMemo(
    () => spaces.flatMap((s) => s.categories).find((c) => c.slug === selectedCatSlug) ?? null,
    [spaces, selectedCatSlug]
  );

  const filteredProducts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCatSlug !== 'all' && p.categorySlug !== selectedCatSlug) return false;
      if (stateFilter === 'live' && p.readinessState !== 'live') return false;
      if (
        stateFilter === 'attention' &&
        p.readinessState !== 'needs-assets' &&
        p.readinessState !== 'needs-attention'
      ) {
        return false;
      }
      if (stateFilter === 'paused' && p.readinessState !== 'paused') return false;
      if (q && !`${p.name} ${p.slug} ${p.categoryName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, selectedCatSlug, stateFilter, deferredSearch]);

  const toggleCategorySetting = async (
    catId: string,
    patch: { isActive?: boolean; showComingSoon?: boolean }
  ) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'category', id: catId, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update category.');
        return;
      }
      setSpaces((prev) =>
        prev.map((sp) => ({
          ...sp,
          categories: sp.categories.map((c) => (c.id === catId ? { ...c, ...patch } : c)),
        }))
      );
      toast.success('Category updated on /showcase.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} label="Updating storefront catalog..." />
      <D2cAdminHeader
        title="D2C Products & Categories"
        subtitle="Manage /showcase spaces, category visibility, 6-check readiness, variants, and SEO."
        infoText="Products automatically publish to /showcase once all 6 readiness checks pass and Pause is off."
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>New D2C Product</span>
            </button>
          ) : null
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Rail: Spaces & Categories */}
        <aside className="lg:col-span-3 bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-[#333333]">
              Spaces &amp; Categories
            </span>
            <button
              type="button"
              onClick={() => setSelectedCatSlug('all')}
              className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                selectedCatSlug === 'all'
                  ? 'bg-[#000000] text-white'
                  : 'bg-[#FAF8F5] text-[#333333] hover:bg-[#F0ECE4]'
              }`}
            >
              All ({products.length})
            </button>
          </div>

          <div className="space-y-3">
            {spaces.map((sp) => (
              <div key={sp.id} className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-2">
                  {sp.name}
                </div>
                <div className="space-y-0.5">
                  {sp.categories.map((cat) => {
                    const active = selectedCatSlug === cat.slug;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCatSlug(cat.slug)}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#000000] text-white font-semibold'
                            : 'text-[#333333] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <span className="truncate">{cat.name}</span>
                        <span
                          className={`text-[11px] shrink-0 ${
                            active ? 'text-white/80' : 'text-[#6B7280]'
                          }`}
                        >
                          {cat.showComingSoon ? 'Soon' : cat._count.products}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Right Main Area */}
        <section className="lg:col-span-9 space-y-4">
          {selectedCategoryObj && (
            <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[16px] font-bold text-[#000000]">{selectedCategoryObj.name}</h2>
                  <span className="text-[11.5px] text-[#6B7280]">HSN {selectedCategoryObj.hsnCode}</span>
                </div>
                <p className="text-[12px] text-[#6B7280]">
                  Slug: {selectedCategoryObj.slug} · {selectedCategoryObj._count.products} product(s)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        toggleCategorySetting(selectedCategoryObj.id, {
                          showComingSoon: !selectedCategoryObj.showComingSoon,
                        })
                      }
                      className={`h-8 px-3 rounded-full text-[12px] font-semibold border cursor-pointer ${
                        selectedCategoryObj.showComingSoon
                          ? 'bg-[#000000] text-white border-[#000000]'
                          : 'bg-white text-[#333333] border-[#D8D3CB]'
                      }`}
                    >
                      {selectedCategoryObj.showComingSoon ? 'Coming Soon: ON' : 'Coming Soon: OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        toggleCategorySetting(selectedCategoryObj.id, {
                          isActive: !selectedCategoryObj.isActive,
                        })
                      }
                      className={`h-8 px-3 rounded-full text-[12px] font-semibold border cursor-pointer ${
                        selectedCategoryObj.isActive
                          ? 'bg-[#000000] text-white border-[#000000]'
                          : 'bg-white text-[#E74C3C] border-[#F5B7B1]'
                      }`}
                    >
                      {selectedCategoryObj.isActive ? 'Visible on Site' : 'Hidden'}
                    </button>
                  </>
                )}
                <Link
                  href={`/d2c/categories/${selectedCategoryObj.slug}/specs`}
                  prefetch={true}
                  className="h-8 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12px] font-semibold text-[#333333] inline-flex items-center gap-1.5"
                >
                  <SlidersHorizontal size={13} />
                  <span>Master Specs</span>
                </Link>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products by name or slug..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D8D3CB] text-[13px] focus:outline-none focus:border-[#000000]"
              />
            </div>
            <PillToggle
              options={[
                { value: 'all', label: `All (${products.length})` },
                { value: 'live', label: 'Live' },
                { value: 'attention', label: 'Needs Work' },
                { value: 'paused', label: 'Paused' },
              ]}
              value={stateFilter}
              onChange={setStateFilter}
            />
          </div>

          {/* Floating-Island Table */}
          <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-[#FAF8F5] border-b border-[#D8D3CB] grid grid-cols-12 text-[11.5px] font-bold uppercase tracking-wider text-[#6B7280]">
              <div className="col-span-5">Product</div>
              <div className="col-span-2">Category</div>
              <div className="col-span-2">Starting Price</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-1 text-right">Edit</div>
            </div>

            <div className="divide-y divide-[#F0ECE4] p-2">
              {filteredProducts.map((p) => {
                const badge = STATE_TONE[p.readinessState];
                return (
                  <Link
                    key={p.id}
                    href={`/d2c/products/${p.slug}`}
                    prefetch={true}
                    className="grid grid-cols-12 items-center px-3 py-3 rounded-lg hover:bg-[#F7F5F0] transition-colors group"
                  >
                    <div className="col-span-5 flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3] overflow-hidden shrink-0 flex items-center justify-center">
                        {p.mainImage ? (
                          <img
                            src={p.mainImage}
                            alt={p.name}
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <span className="text-[10px] text-[#6B7280]">–</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-[#000000] truncate">
                          {p.name}
                        </div>
                        <div className="text-[11.5px] text-[#6B7280] truncate">
                          {p.slug} · {p.variantCount} variant{p.variantCount === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 text-[12.5px] text-[#333333] truncate">
                      {p.categoryName}
                    </div>
                    <div className="col-span-2 text-[13px] font-semibold text-[#000000]">
                      {formatRupeesFromPaise(p.startingPaise)}
                    </div>
                    <div className="col-span-2">
                      <StatusBadge tone={badge.tone} label={badge.label} />
                    </div>
                    <div className="col-span-1 flex justify-end text-[#6B7280] group-hover:text-[#000000]">
                      <ChevronRight size={17} />
                    </div>
                  </Link>
                );
              })}
              {filteredProducts.length === 0 && (
                <div className="py-12 text-center text-[13px] text-[#6B7280]">
                  No D2C products match your current filter.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {wizardOpen && (
        <CreateProductWizardModal
          categories={flatCategories}
          masterProducts={masterProducts}
          books={books}
          defaultCategoryId={selectedCategoryObj?.id}
          isSuperAdmin={isSuperAdmin}
          onCreated={(newRow) => {
            setWizardOpen(false);
            setProducts((prev) => [newRow, ...prev]);
            router.refresh();
          }}
          onClose={() => setWizardOpen(false)}
        />
      )}
    </div>
  );
}
