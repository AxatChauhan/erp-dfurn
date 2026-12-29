'use client';

import React, { useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

type TextSection = 'seo' | 'about' | 'faqs' | 'alt';

export default function ProductTextTab({
  slug,
  productName,
  startingPriceLabel,
  seoTitle,
  setSeoTitle,
  seoDescription,
  setSeoDescription,
  intro,
  setIntro,
  paragraphsText,
  setParagraphsText,
  highlightsText,
  setHighlightsText,
  faqs,
  setFaqs,
  offeredShadeCodes,
  altTexts,
  setAltTexts,
}: {
  slug: string;
  productName: string;
  startingPriceLabel: string;
  seoTitle: string;
  setSeoTitle: (v: string) => void;
  seoDescription: string;
  setSeoDescription: (v: string) => void;
  intro: string;
  setIntro: (v: string) => void;
  paragraphsText: string;
  setParagraphsText: (v: string) => void;
  highlightsText: string;
  setHighlightsText: (v: string) => void;
  faqs: Array<{ q: string; a: string }>;
  setFaqs: React.Dispatch<React.SetStateAction<Array<{ q: string; a: string }>>>;
  offeredShadeCodes: string[];
  altTexts: Record<string, string>;
  setAltTexts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}) {
  const [sub, setSub] = useState<TextSection>('seo');
  const [draftBusy, setDraftBusy] = useState(false);

  const handleGenerateDraft = async () => {
    setDraftBusy(true);
    try {
      const res = await fetch(`/api/d2c-admin/products/${encodeURIComponent(slug)}/ai-draft`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.draft) {
        toast.error(json.error || 'Could not generate copy draft.');
        return;
      }
      const d = json.draft;
      if (!seoTitle.trim()) setSeoTitle(d.seoTitle);
      if (!seoDescription.trim()) setSeoDescription(d.seoDescription);
      if (!intro.trim()) setIntro(d.intro);
      if (!paragraphsText.trim()) setParagraphsText((d.descriptionParagraphs || []).join('\n\n'));
      if (!highlightsText.trim()) setHighlightsText((d.highlights || []).join('\n'));
      setAltTexts((prev) => ({ ...(d.altTexts || {}), ...prev }));
      toast.success('Filled empty website text fields for review. Click Save Changes when ready.');
    } finally {
      setDraftBusy(false);
    }
  };

  const previewTitle = seoTitle.trim() || `${productName} · D'furn`;
  const previewDesc =
    seoDescription.trim() ||
    `${intro.trim() || productName} Starting from ${startingPriceLabel} incl. GST.`;

  return (
    <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Vertical Sub-tabs */}
      <div className="lg:col-span-3 space-y-1.5">
        {(
          [
            ['seo', 'Search & Social Previews'],
            ['about', 'About & Highlights'],
            ['faqs', `Questions (${faqs.length})`],
            ['alt', `Shade Alt Texts (${offeredShadeCodes.length})`],
          ] as Array<[TextSection, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSub(id)}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[12.5px] font-semibold cursor-pointer ${
              sub === id
                ? 'bg-[#000000] text-white'
                : 'bg-[#FAF8F5] text-[#333333] hover:bg-[#F0ECE4]'
            }`}
          >
            {label}
          </button>
        ))}

        <div className="mt-4 p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] space-y-2 text-[11.5px]">
          <div className="font-bold text-[#000000]">Write Copy Draft</div>
          <p className="text-[#6B7280]">Fills only empty SEO, intro, highlights, and alt text fields from product specs.</p>
          <button
            type="button"
            disabled={draftBusy}
            onClick={handleGenerateDraft}
            className="w-full h-8 px-3 rounded-lg bg-[#000000] hover:bg-[#333333] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles size={13} />
            <span>{draftBusy ? 'Drafting...' : 'Draft Empty Fields'}</span>
          </button>
        </div>

        <div className="mt-4 p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] space-y-1.5 text-[11.5px]">
          <div className="font-bold text-[#000000]">Ready for AI Answers</div>
          <div className={faqs.length >= 2 ? 'text-[#27AE60]' : 'text-[#6B7280]'}>
            {faqs.length >= 2 ? '✓' : '–'} 2+ plain buyer Q&amp;As
          </div>
          <div className={intro.trim().length > 20 ? 'text-[#27AE60]' : 'text-[#6B7280]'}>
            {intro.trim().length > 20 ? '✓' : '–'} Plain intro summary
          </div>
          <div className={startingPriceLabel !== '–' ? 'text-[#27AE60]' : 'text-[#6B7280]'}>
            {startingPriceLabel !== '–' ? '✓' : '–'} Verified starting price ({startingPriceLabel})
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="lg:col-span-9 space-y-4">
        {sub === 'seo' && (
          <div className="space-y-4">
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

            {/* Live SERP & Link Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] space-y-1">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Google Search Preview
                </div>
                <div className="text-[11px] text-[#27AE60]">
                  https://dfurn.in/showcase/products/{slug}
                </div>
                <div className="text-[15px] font-semibold text-[#1A0DAB]">{previewTitle}</div>
                <div className="text-[12px] text-[#4B5563] line-clamp-2">{previewDesc}</div>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] space-y-1">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B7280]">
                  WhatsApp &amp; Social Link Preview
                </div>
                <div className="text-[13.5px] font-bold text-[#000000]">{previewTitle}</div>
                <div className="text-[12px] text-[#4B5563] line-clamp-2">{previewDesc}</div>
                <div className="text-[11px] font-semibold text-[#FF7700]">
                  Starting from {startingPriceLabel} · Made to Order
                </div>
              </div>
            </div>
          </div>
        )}

        {sub === 'about' && (
          <div className="space-y-4">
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
                  rows={6}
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
                  rows={6}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  className="w-full p-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>
          </div>
        )}

        {sub === 'faqs' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-[#000000]">Customer FAQs</h3>
              <button
                type="button"
                onClick={() => setFaqs((prev) => [...prev, { q: '', a: '' }])}
                className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Question</span>
              </button>
            </div>
            {faqs.length === 0 ? (
              <p className="text-[12.5px] text-[#6B7280] py-4">No FAQs added yet.</p>
            ) : (
              faqs.map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.q}
                      placeholder="Question (e.g. Is the cover removable?)"
                      onChange={(e) =>
                        setFaqs((prev) => prev.map((x, i) => (i === idx ? { ...x, q: e.target.value } : x)))
                      }
                      className="flex-1 h-9 px-3 rounded border border-[#D8D3CB] bg-white text-[12.5px] font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#E74C3C] p-1 cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={item.a}
                    placeholder="Direct, concise answer..."
                    onChange={(e) =>
                      setFaqs((prev) => prev.map((x, i) => (i === idx ? { ...x, a: e.target.value } : x)))
                    }
                    className="w-full p-2.5 rounded border border-[#D8D3CB] bg-white text-[12.5px]"
                  />
                </div>
              ))
            )}
          </div>
        )}

        {sub === 'alt' && (
          <div className="space-y-2.5">
            <h3 className="text-[14px] font-bold text-[#000000]">Shade Image Alt Texts</h3>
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
        )}
      </div>
    </div>
  );
}
