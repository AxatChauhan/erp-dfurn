'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { LogOut, Package, Trash2, X } from 'lucide-react';
import { useShowcase } from './ShowcaseContext';
import { computeClampedOriginVars } from './originUtils';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';

export function AccountSheet() {
  const {
    accountOpen,
    closeAccount,
    navOrigin,
    user,
    signOut,
    savedSwatches,
    removeSavedSwatch,
    navigateWithOrigin,
  } = useShowcase();

  useEffect(() => {
    if (!accountOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAccount();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [accountOpen, closeAccount]);

  if (!accountOpen) return null;

  const vp =
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 };
  const originVars = computeClampedOriginVars(navOrigin, vp, 'drawer') as React.CSSProperties;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account"
      data-testid="d2c-account-sheet"
      className="fixed inset-0 z-[70] flex justify-end"
    >
      <div
        className="absolute inset-0 bg-[#141311]/35 backdrop-blur-[2px]"
        onClick={closeAccount}
        aria-hidden="true"
      />
      <aside
        style={originVars}
        className="df-origin-panel df-origin-panel-enter relative z-10 w-full sm:max-w-md bg-white text-[#141311] sm:border-l border-[#e6e3dd] h-[100dvh] flex flex-col justify-between p-5 sm:p-8 df-safe-bottom overscroll-contain overflow-y-auto"
      >
        <div className="space-y-8">
          <div className="flex items-center justify-between border-b border-[#e6e3dd] pb-4">
            <h2 className="text-[18px] font-medium tracking-[-0.02em]">
              <CipherText text={user ? `Hello, ${user.name}` : 'Account'} triggerKey={user?.email || 'guest'} />
            </h2>
            <button
              type="button"
              onClick={closeAccount}
              aria-label="Close account panel"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.65} aria-hidden="true" />
            </button>
          </div>

          {user ? (
            <div className="space-y-6">
              <div className="p-4 bg-[#f7f6f4] space-y-1">
                <p className="text-[13px] font-medium">{user.name}</p>
                <p className="text-[13px] text-[#5a564f]">
                  {user.mobile ? `+91 ${user.mobile}` : user.email}
                </p>
                <p className="text-[11px] uppercase tracking-[0.08em] text-[#7c766d] pt-1">
                  {user.mobile ? 'Verified customer session' : 'Member session'}
                </p>
              </div>

              <div className="space-y-2.5">
                <Link
                  href="/showcase/account"
                  onClick={(e) => {
                    e.preventDefault();
                    closeAccount();
                    navigateWithOrigin('/showcase/account', e.currentTarget);
                  }}
                  className="w-full h-11 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-[12px] font-medium uppercase tracking-[0.08em] flex items-center justify-center gap-2 transition-colors"
                >
                  <Package className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>Orders, Addresses &amp; Invoices</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-[15px] leading-relaxed text-[#5a564f]">
                Sign in to save bespoke finishes, track made-to-order builds, and return to curated room sets.
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <Link
                  href="/showcase/login"
                  onClick={(e) => {
                    e.preventDefault();
                    closeAccount();
                    navigateWithOrigin('/showcase/login', e.currentTarget);
                  }}
                  className="w-full h-11 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-medium uppercase tracking-[0.08em] flex items-center justify-center transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href="/showcase/login?mode=signup"
                  onClick={(e) => {
                    e.preventDefault();
                    closeAccount();
                    navigateWithOrigin('/showcase/login?mode=signup', e.currentTarget);
                  }}
                  className="w-full h-11 rounded-full border border-[#141311] text-[#141311] text-[13px] font-medium uppercase tracking-[0.08em] flex items-center justify-center hover:bg-black/5 transition-colors"
                >
                  Create account
                </Link>
              </div>
            </div>
          )}

          {/* Saved digital finishes */}
          <div className="pt-4 border-t border-[#e6e3dd] space-y-3">
            <div className="flex items-center justify-between text-[12px] uppercase tracking-[0.08em] text-[#5a564f]">
              <span>Saved finishes</span>
              <CountUpNumber value={savedSwatches.length} />
            </div>

            {savedSwatches.length === 0 ? (
              <p className="text-[13px] text-[#7c766d]">
                Tap &ldquo;Save finish to shortlist&rdquo; on any product page to compare finishes online.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {savedSwatches.map((sample) => (
                  <li
                    key={`${sample.productId}-${sample.swatchName}`}
                    className="flex items-center justify-between gap-3 p-2.5 bg-[#f7f6f4]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-7 h-7 rounded-sm border border-black/10 shrink-0"
                        style={{ backgroundColor: sample.hex }}
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium truncate">{sample.swatchName}</p>
                        <p className="text-[12px] text-[#5a564f] truncate">{sample.productName}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${sample.swatchName} sample`}
                      onClick={() => removeSavedSwatch(sample.productId, sample.swatchName)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5a564f] hover:text-[#141311] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.65} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => {
              signOut();
              closeAccount();
            }}
            className="mt-8 w-full h-11 rounded-full border border-[#141311] text-[#141311] text-[13px] font-medium uppercase tracking-[0.08em] flex items-center justify-center gap-2 hover:bg-black/5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        ) : null}
      </aside>
    </div>
  );
}
