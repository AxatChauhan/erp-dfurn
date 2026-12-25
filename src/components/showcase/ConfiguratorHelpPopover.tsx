'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

export interface ConfiguratorHelpPopoverProps {
  title: string;
  summary: string;
  bullets?: string[];
  align?: 'left' | 'right';
}

/**
 * Lightweight ? explainer popover keeping detailed guidance off the main flow
 * (Herman Miller fit/care guide + dfurn-erp "long explanations live behind info icon").
 */
export function ConfiguratorHelpPopover({
  title,
  summary,
  bullets = [],
  align = 'right',
}: ConfiguratorHelpPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const popId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={`${title} info`}
        aria-expanded={open}
        aria-controls={popId}
        onClick={() => setOpen((v) => !v)}
        className="w-5 h-5 rounded-full text-[#726d64] hover:text-[#141311] focus-visible:outline-2 focus-visible:outline-[#FF7700] flex items-center justify-center cursor-pointer transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={popId}
          role="dialog"
          aria-label={title}
          className={`absolute top-full mt-2 z-50 w-72 rounded-xl bg-white text-[#141311] border border-[#d8d3cb] shadow-xl p-3.5 text-left space-y-2 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[12px] font-semibold leading-snug">{title}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={`Close ${title} guide`}
              className="text-[#726d64] hover:text-[#141311] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-[#4b4842]">{summary}</p>
          {bullets.length > 0 ? (
            <ul className="space-y-1 text-[11px] text-[#4b4842] list-disc pl-4 marker:text-[#141311]">
              {bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
