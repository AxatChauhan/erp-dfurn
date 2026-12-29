'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Clock, X } from 'lucide-react';
import type { D2CProduct } from './d2cCatalogEnrichment';
import {
  CUSHION_PROFILE_OPTIONS,
  FRAME_FINISH_OPTIONS,
  ROPE_WEAVE_COLORS,
  WEAVE_ROPE_STYLES,
} from './d2cCustomizationOptions';
import {
  OWN_FABRIC_CREDIT_INR,
  getDefaultSizeId,
  resolveHybridConfiguration,
  resolveProductCapabilities,
  resolveProductSizes,
  type ChaiseSide,
  type FabricSelectionMode,
} from './d2cHybridEngine';
import { SizeFootprintGlyph } from './SizeFootprintGlyph';
import {
  computeClampedOriginVars,
  useAnimatedPresence,
  type TriggerOrigin,
} from './ShowcaseMicroUI';
import { LiveProductPreview } from './LiveProductPreview';
import { CipherText } from './CipherText';
import { CountUpPrice } from './CountUpValue';
import { DrapedMaterialSample } from './DrapedMaterialSample';
import { formatInr } from './quotePricing';

export interface CustomizeModalProps {
  product: D2CProduct | null;
  selectedSwatchIndex: number;
  origin?: TriggerOrigin | null;
  onSelectSwatch: (productId: string, swatchIndex: number) => void;
  onAddToBag: (
    product: D2CProduct,
    swatchName: string,
    configuredPriceOverride?: number,
    meta?: {
      shadeCode?: string | null;
      sizeCode?: string;
      sizeLabel?: string;
      variantKey?: string;
      sku?: string;
    }
  ) => void;
  onClose: () => void;
}

/**
 * Quick Finish Customizer Modal powered by product capabilities:
 * only shows relevant physical controls (no powder-coat or rope on indoor sofas).
 */
export function CustomizeModal({
  product,
  selectedSwatchIndex,
  origin = null,
  onSelectSwatch,
  onAddToBag,
  onClose,
}: CustomizeModalProps) {
  const { shouldRender, isClosing } = useAnimatedPresence(Boolean(product), 175);
  const [sectionTab, setSectionTab] = useState<'size' | 'fabric' | 'weave' | 'frame'>('fabric');
  const [sizeId, setSizeId] = useState<string>('');
  const [chaiseSide, setChaiseSide] = useState<ChaiseSide>('left');
  const [fabricMode, setFabricMode] = useState<FabricSelectionMode>('studio');
  const [catalogueId, setCatalogueId] = useState<string>('NOVEL');
  const [catalogueShadeCode, setCatalogueShadeCode] = useState<string>('NOVEL-07');
  const [weaveStyleIdx, setWeaveStyleIdx] = useState(0);
  const [ropeColorIdx, setRopeColorIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [cushionIdx, setCushionIdx] = useState(0);

  const sizes = useMemo(() => (product ? resolveProductSizes(product) : []), [product]);
  const capabilities = useMemo(
    () => (product ? resolveProductCapabilities(product) : null),
    [product]
  );

  useEffect(() => {
    if (!product || !capabilities) return;
    const raf = window.requestAnimationFrame(() => {
      setSizeId(getDefaultSizeId(sizes, product));
      setFabricMode('studio');
      setWeaveStyleIdx(0);
      setRopeColorIdx(0);
      setFrameIdx(capabilities.allowedFrameIndices[0] ?? 0);
      setCushionIdx(capabilities.allowedCushionIndices[0] ?? 0);
      setSectionTab('fabric');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [product, sizes, capabilities]);

  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  const activeSizeId = sizeId || (product ? getDefaultSizeId(sizes, product) : '3s');

  const resolved = useMemo(() => {
    if (!product) return null;
    return resolveHybridConfiguration(product, {
      sizeId: activeSizeId,
      chaiseSide,
      fabricMode,
      swatchIndex: selectedSwatchIndex,
      catalogueId,
      catalogueShadeCode,
      ownFabricWay: 'send',
      weaveStyleIdx,
      ropeColorIdx,
      frameIdx,
      cushionIdx,
    });
  }, [
    product,
    activeSizeId,
    chaiseSide,
    fabricMode,
    selectedSwatchIndex,
    catalogueId,
    catalogueShadeCode,
    weaveStyleIdx,
    ropeColorIdx,
    frameIdx,
    cushionIdx,
  ]);

  if (!shouldRender || !product || !resolved || !capabilities) return null;

  const activeSwatch = product.swatches[selectedSwatchIndex] ?? product.swatches[0];
  const vp =
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 };
  const originVars = computeClampedOriginVars(origin, vp, 'dialog') as React.CSSProperties;

  const modalTabs = [
    { id: 'size' as const, label: 'Size' },
    { id: 'fabric' as const, label: capabilities.isTableOrStorage ? 'Finish' : 'Upholstery' },
    ...(capabilities.hasWeaveOrRope ? [{ id: 'weave' as const, label: 'Weaves & Rope' }] : []),
    { id: 'frame' as const, label: capabilities.frameTabLabel },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
      data-testid="d2c-customize-modal"
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/35 p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={originVars}
        className={`df-origin-panel ${
          isClosing ? 'df-origin-panel-exit' : 'df-origin-panel-enter'
        } bg-white text-[#141311] rounded-t-2xl sm:rounded-2xl max-w-xl w-full max-h-[94dvh] sm:max-h-[92svh] flex flex-col overflow-hidden shadow-2xl border border-[#e6e3dd]`}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#e6e3dd] flex items-center justify-between gap-4 bg-[#FAF8F5] shrink-0">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FF7700]">
              Studio Customizer · {product.rangeLabel}
            </span>
            <h3 id="customize-modal-title" className="text-base font-semibold text-[#141311]">
              {product.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize modal"
            className="min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full bg-white border border-[#e6e3dd] hover:border-[#141311] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 flex-1 min-h-0 overscroll-contain overflow-y-auto">
          <div className="bg-white border border-[#e6e3dd] rounded-xl p-3 flex items-center justify-center h-36 sm:h-40 relative overflow-hidden">
            <LiveProductPreview
              src={resolved.variantImage || activeSwatch.image || product.image}
              alt={`${product.name} in ${resolved.activeSwatchName}`}
              tintHex={resolved.activeHex}
              applyLiveTint={resolved.needsLiveTint}
              isCalico={fabricMode === 'own'}
              mirrorImage={resolved.mirrorImage}
              sizes="480px"
              className="object-contain p-2"
            />

            <div className="absolute left-3 top-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 border border-[#e6e3dd] text-[10.5px] font-medium">
              <Clock className="w-3 h-3 text-[#141311]" aria-hidden="true" />
              <span>Made to order · {resolved.leadTimeDays} days</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAF8F5] border border-[#e6e3dd] rounded-xl p-3">
            <div>
              <span className="text-[#726d64] block">Dimensions</span>
              <strong className="text-[#141311] font-medium">{resolved.dimensionsText}</strong>
            </div>
            <div>
              <span className="text-[#726d64] block">Build Timing</span>
              <strong className="text-[#141311] font-medium">{resolved.dispatchLabel}</strong>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1 gap-3">
            <span className="text-[#726d64] min-w-0">
              Spec:{' '}
              <CipherText
                text={resolved.summaryLabel}
                triggerKey={`${product.id}-${resolved.sku}`}
                className="font-medium text-[#141311]"
              />
            </span>
            <CountUpPrice value={resolved.configuredPriceInr} className="text-base font-semibold shrink-0" />
          </div>

          {resolved.warnings.length > 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-[#E74C3C]/30 bg-[#E74C3C]/8 px-3 py-2 text-[11px] text-[#E74C3C]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{resolved.warnings[0].message}</span>
            </div>
          ) : null}

          <div className="space-y-3">
            <div
              className="flex items-center gap-1.5 border-b border-[#e6e3dd] pb-2 flex-wrap"
              role="tablist"
              aria-label="Customization layers"
            >
              {modalTabs.map((tab) => {
                const active = sectionTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSectionTab(tab.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#141311] text-white'
                        : 'bg-[#F4F3ED] text-[#4b4842] hover:text-[#141311]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {sectionTab === 'size' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {sizes.map((sz) => {
                    const active = sz.id === activeSizeId;
                    return (
                      <button
                        key={sz.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSizeId(sz.id)}
                        className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 cursor-pointer transition ${
                          active
                            ? 'border-[#141311] bg-[#141311] text-white'
                            : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                        }`}
                      >
                        <SizeFootprintGlyph
                          shape={sz.shape}
                          chaiseSide={chaiseSide}
                          active={active}
                        />
                        <span className="text-[11.5px] font-semibold leading-tight">
                          {sz.shortLabel}
                        </span>
                        <span
                          className={`text-[10px] ${active ? 'text-white/75' : 'text-[#726d64]'}`}
                        >
                          {sz.dims[0]} mm L
                        </span>
                      </button>
                    );
                  })}
                </div>
                {resolved.size.supportsChaiseSide ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#726d64]">Chaise orientation:</span>
                    {(['left', 'right'] as const).map((side) => {
                      const active = chaiseSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setChaiseSide(side)}
                          className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition ${
                            active
                              ? 'bg-[#141311] text-white'
                              : 'bg-[#F4F3ED] text-[#4b4842] hover:text-[#141311]'
                          }`}
                        >
                          {side === 'left' ? 'Left Facing' : 'Right Facing'}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            )}

            {sectionTab === 'fabric' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {product.swatches.map((swatch, idx) => {
                    const isSelected = fabricMode === 'studio' && idx === selectedSwatchIndex;
                    return (
                      <button
                        key={swatch.name}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setFabricMode('studio');
                          onSelectSwatch(product.id, idx);
                        }}
                        className={`px-3 py-1.5 rounded-full border text-xs flex items-center gap-2 transition cursor-pointer ${
                          isSelected
                            ? 'border-[#141311] bg-[#141311] text-white'
                            : 'border-[#e6e3dd] bg-white text-[#141311] hover:border-[#141311]'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full overflow-hidden border border-black/15 shrink-0">
                          <DrapedMaterialSample
                            hex={swatch.hex}
                            family={product.materialFamily}
                            variant="chip"
                          />
                        </span>
                        <span>{swatch.name}</span>
                      </button>
                    );
                  })}

                  {capabilities.featuredCatalogueSwatches.map((feat) => {
                    const isSelected =
                      fabricMode === 'catalogue' &&
                      catalogueId === feat.catalogueId &&
                      catalogueShadeCode === feat.shadeCode;
                    return (
                      <button
                        key={feat.shadeCode}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setFabricMode('catalogue');
                          setCatalogueId(feat.catalogueId);
                          setCatalogueShadeCode(feat.shadeCode);
                        }}
                        className={`px-3 py-1.5 rounded-full border text-xs flex items-center gap-2 transition cursor-pointer ${
                          isSelected
                            ? 'border-[#141311] bg-[#141311] text-white'
                            : 'border-[#e6e3dd] bg-white text-[#141311] hover:border-[#141311]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: feat.hex }}
                        />
                        <span>{feat.label}</span>
                      </button>
                    );
                  })}

                  {resolved.supportsOwnFabric ? (
                    <button
                      type="button"
                      aria-pressed={fabricMode === 'own'}
                      onClick={() => setFabricMode('own')}
                      className={`px-3 py-1.5 rounded-full border text-xs flex items-center gap-2 transition cursor-pointer ${
                        fabricMode === 'own'
                          ? 'border-[#141311] bg-[#141311] text-white'
                          : 'border-[#e6e3dd] bg-[#FAF8F5] text-[#141311] hover:border-[#141311]'
                      }`}
                    >
                      <span>Own Fabric (-{formatInr(OWN_FABRIC_CREDIT_INR)})</span>
                    </button>
                  ) : null}
                </div>
                {fabricMode === 'own' && resolved.fabricNeedText ? (
                  <p className="text-[11px] text-[#4b4842] bg-[#FAF8F5] border border-[#e6e3dd] rounded-lg px-3 py-2">
                    {resolved.fabricNeedText}
                  </p>
                ) : null}
              </div>
            )}

            {sectionTab === 'weave' && capabilities.hasWeaveOrRope && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  {WEAVE_ROPE_STYLES.map((st, idx) => {
                    const active = idx === weaveStyleIdx;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setWeaveStyleIdx(idx)}
                        className={`text-left px-2.5 py-2 rounded-lg border text-[11px] transition cursor-pointer ${
                          active
                            ? 'border-[#141311] bg-[#141311] text-white'
                            : 'border-[#e6e3dd] bg-white text-[#4b4842] hover:border-[#141311]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold block">{st.label}</span>
                          {st.priceDelta > 0 ? (
                            <span className={`text-[10px] ${active ? 'text-white/75' : 'text-[#726d64]'}`}>
                              +{formatInr(st.priceDelta)}
                            </span>
                          ) : null}
                        </div>
                        <span
                          className={`text-[10px] line-clamp-1 ${active ? 'text-white/75' : 'text-[#726d64]'}`}
                        >
                          {st.spec}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ROPE_WEAVE_COLORS.map((rc, idx) => {
                    const active = idx === ropeColorIdx;
                    return (
                      <button
                        key={rc.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRopeColorIdx(idx)}
                        className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center gap-1.5 cursor-pointer transition ${
                          active
                            ? 'border-[#141311] bg-[#141311] text-white'
                            : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                        }`}
                      >
                        <span className="w-3.5 h-3.5 rounded-full overflow-hidden border border-black/15 shrink-0">
                          <DrapedMaterialSample hex={rc.hex} family="Star Rope" variant="chip" />
                        </span>
                        <span>{rc.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {sectionTab === 'frame' && (
              <div className="space-y-2.5">
                <span className="text-[10.5px] uppercase tracking-[0.12em] text-[#726d64] block">
                  {capabilities.frameSectionLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {capabilities.allowedFrameIndices.map((idx) => {
                    const fr = FRAME_FINISH_OPTIONS[idx];
                    if (!fr) return null;
                    const active = idx === frameIdx;
                    return (
                      <button
                        key={fr.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFrameIdx(idx)}
                        className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center gap-1.5 cursor-pointer transition ${
                          active
                            ? 'border-[#141311] bg-[#141311] text-white'
                            : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: fr.hex }}
                        />
                        <span>{fr.name}</span>
                      </button>
                    );
                  })}
                </div>
                {capabilities.hasCushions ? (
                  <div className="space-y-1.5 pt-1" role="radiogroup" aria-label="Cushion comfort core">
                    {capabilities.allowedCushionIndices.map((idx) => {
                      const cp = CUSHION_PROFILE_OPTIONS[idx];
                      if (!cp) return null;
                      const active = idx === cushionIdx;
                      const delta = idx !== capabilities.allowedCushionIndices[0] ? cp.priceDelta : 0;
                      return (
                        <button
                          key={cp.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setCushionIdx(idx)}
                          className={`w-full text-left px-3 py-2 rounded-xl border text-[11px] cursor-pointer transition ${
                            active
                              ? 'border-[#141311] bg-[#141311] text-white'
                              : 'border-[#c7c0b5] bg-white text-[#141311] hover:border-[#141311]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <span
                                aria-hidden="true"
                                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                  active ? 'border-white' : 'border-[#8e8679]'
                                }`}
                              >
                                {active ? <span className="w-1.5 h-1.5 rounded-full bg-white" /> : null}
                              </span>
                              <span>{cp.name}</span>
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                                active ? 'bg-white/15 text-white' : 'bg-[#F4F3ED] text-[#4b4842]'
                              }`}
                            >
                              {delta > 0 ? `+${formatInr(delta)}` : 'Included'}
                            </span>
                          </div>
                          <span className={`block pl-5 mt-0.5 text-[10px] ${active ? 'text-white/80' : 'text-[#5c564d]'}`}>
                            {cp.detail}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-[#e6e3dd] bg-[#FAF8F5] df-safe-bottom flex flex-col sm:flex-row gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const offered =
                'offeredShadeCodes' in product && Array.isArray((product as { offeredShadeCodes?: string[] }).offeredShadeCodes)
                  ? (product as { offeredShadeCodes: string[] }).offeredShadeCodes[selectedSwatchIndex] ?? null
                  : null;
              const resolvedShadeCode =
                fabricMode === 'catalogue'
                  ? catalogueShadeCode
                  : fabricMode === 'own'
                    ? 'OWN'
                    : offered;
              onAddToBag(product, resolved.summaryLabel, resolved.configuredPriceInr, {
                shadeCode: resolvedShadeCode,
                sizeCode: resolved.size.id,
                sizeLabel: resolved.size.label,
                sku: resolved.sku,
              });
              onClose();
            }}
            className="flex-1 min-h-[44px] py-2.5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-semibold transition cursor-pointer df-squash-press"
          >
            Add to Cart · <CountUpPrice value={resolved.configuredPriceInr} tone="light" />
          </button>
          <Link
            href={`/showcase/products/${product.id}`}
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 rounded-full border border-[#e6e3dd] hover:border-[#141311] bg-white text-xs font-medium text-[#141311] flex items-center justify-center gap-1.5 transition"
          >
            <span>Full Studio Specs</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.65} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
