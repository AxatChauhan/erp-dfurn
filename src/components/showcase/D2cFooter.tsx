'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { D2C_PRIMARY_CATEGORIES, MEGA_MENU_RANGES } from './showcaseCategories';
import { TrustPolicyModal, type TrustPolicyTopic } from './TrustPolicyModal';
import { useShowcase } from './ShowcaseContext';

export function D2cFooter() {
  const { replayIntro, navigateWithOrigin, catalogSpaces, policies, siteConfig } = useShowcase();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [policyTopic, setPolicyTopic] = useState<TrustPolicyTopic | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setSubscribing(true);
    try {
      const res = await fetch('/api/showcase/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setError(j.error || 'Could not subscribe right now.');
        return;
      }
      setEmail('');
      toast.success("Subscribed to D'furn releases and material notes.");
    } catch {
      setError('Network error while subscribing.');
    } finally {
      setSubscribing(false);
    }
  };

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigateWithOrigin(href, e.currentTarget);
  };

  return (
    <footer
      data-testid="d2c-footer"
      className="relative bg-[#f2efe8] text-[#141311] px-5 sm:px-8 lg:px-12 pt-14 sm:pt-24 pb-10 df-safe-bottom overflow-hidden"
    >
      {/* Top trailing fade so the footer dissolves softly out of the page without a sharp edge */}
      <div
        aria-hidden="true"
        className="df-footer-trailing-fade pointer-events-none absolute inset-x-0 top-0 h-14 sm:h-20"
      />
      <div className="relative z-10 max-w-[1440px] mx-auto space-y-10 sm:space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Brand + Newsletter */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center">
              <Image
                src="/logo.png"
                alt="d'furn"
                width={92}
                height={26}
                className="h-5.5 w-auto object-contain mix-blend-multiply"
              />
            </div>
            <p className="text-[15px] leading-relaxed text-[#4b4842] max-w-sm">
              Made-to-order indoor and all-weather outdoor furniture built in our own Indian workshops.
            </p>
            <form onSubmit={handleSubscribe} className="max-w-sm space-y-2" noValidate>
              <label htmlFor="d2c-footer-email" className="block text-[11px] uppercase tracking-[0.12em] text-[#726d64]">
                Journal &amp; new weaves
              </label>
              <div className="flex items-center border-b border-[#cfcac0] focus-within:border-[#FF7700] pb-2 gap-3 transition-colors">
                <input
                  id="d2c-footer-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEmail(next);
                    if (error && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.trim())) {
                      setError('');
                    }
                  }}
                  onBlur={() => {
                    const cleaned = email.trim();
                    if (cleaned && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
                      setError('Enter a valid email address.');
                    }
                  }}
                  placeholder="you@domain.com"
                  className="w-full min-w-0 bg-transparent text-base sm:text-[14px] text-[#141311] placeholder:text-[#726d64]/70 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={subscribing}
                  className="min-h-[44px] sm:min-h-0 text-[12px] uppercase tracking-[0.1em] text-[#FF7700] hover:text-[#141311] disabled:opacity-50 flex items-center gap-1 cursor-pointer shrink-0 transition-colors font-medium df-squash-press"
                >
                  <span>{subscribing ? 'Joining...' : 'Join'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              {error ? <p role="alert" className="text-[12px] text-[#9e3f2d]">{error}</p> : null}
            </form>
          </div>

          {/* Columns */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 text-[14px]">
            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#726d64]">Rooms</p>
              <ul className="space-y-2 text-[#4b4842]">
                {(catalogSpaces.length > 0 ? catalogSpaces : D2C_PRIMARY_CATEGORIES).map((cat) => (
                  <li key={cat.slug}>
                    <Link
                      href={`/showcase/categories/${cat.slug}`}
                      onClick={(e) => handleNav(e, `/showcase/categories/${cat.slug}`)}
                      className="hover:text-[#FF7700] transition-colors"
                    >
                      {cat.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#726d64]">Ranges</p>
              <ul className="space-y-2 text-[#4b4842]">
                {MEGA_MENU_RANGES.slice(0, 6).map((range) => (
                  <li key={range.slug}>
                    <Link
                      href={`/showcase/categories/${range.categorySlug}?range=${range.slug}`}
                      onClick={(e) =>
                        handleNav(e, `/showcase/categories/${range.categorySlug}?range=${range.slug}`)
                      }
                      className="hover:text-[#FF7700] transition-colors"
                    >
                      {range.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#726d64]">Care &amp; Trust</p>
              <ul className="space-y-2 text-[#4b4842]">
                <li>
                  <button
                    type="button"
                    data-testid="d2c-footer-warranty-trigger"
                    onClick={() => setPolicyTopic('warranty')}
                    className="text-left hover:text-[#FF7700] transition-colors cursor-pointer"
                  >
                    5-Yr Warranty &amp; Quality
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyTopic('timeline')}
                    className="text-left hover:text-[#FF7700] transition-colors cursor-pointer"
                  >
                    15+ Day Build
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyTopic('delivery')}
                    className="text-left hover:text-[#FF7700] transition-colors cursor-pointer"
                  >
                    Delivery &amp; Room Fit
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyTopic('trade')}
                    className="text-left hover:text-[#FF7700] transition-colors cursor-pointer"
                  >
                    Architect &amp; Trade
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#726d64]">Studio</p>
              <ul className="space-y-2 text-[#4b4842]">
                <li>
                  <Link href="/showcase/products" onClick={(e) => handleNav(e, '/showcase/products')} className="hover:text-[#FF7700] transition-colors">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/sets" onClick={(e) => handleNav(e, '/showcase/sets')} className="hover:text-[#FF7700] transition-colors">
                    Curated Sets
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/about" onClick={(e) => handleNav(e, '/showcase/about')} className="hover:text-[#FF7700] transition-colors">
                    About D&apos;furn
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/login" onClick={(e) => handleNav(e, '/showcase/login')} className="hover:text-[#FF7700] transition-colors">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/help" onClick={(e) => handleNav(e, '/showcase/help')} className="hover:text-[#FF7700] transition-colors">
                    Track Order &amp; Support
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/dealer" onClick={(e) => handleNav(e, '/showcase/dealer')} className="hover:text-[#FF7700] transition-colors">
                    Dealer &amp; Trade
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/policies" onClick={(e) => handleNav(e, '/showcase/policies')} className="hover:text-[#FF7700] transition-colors">
                    Policies &amp; Legal
                  </Link>
                </li>
                {policies.map((pol) => (
                  <li key={pol.slug}>
                    <Link
                      href={`/showcase/policies/${pol.slug}`}
                      onClick={(e) => handleNav(e, `/showcase/policies/${pol.slug}`)}
                      className="hover:text-[#FF7700] transition-colors"
                    >
                      {pol.title}
                    </Link>
                  </li>
                ))}
                <li className="pt-2">
                  <button
                    type="button"
                    data-testid="d2c-replay-intro"
                    onClick={replayIntro}
                    className="inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.08em] text-[#FF7700] hover:text-[#141311] cursor-pointer transition-colors font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Replay intro</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-[#ded9cf] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12px] text-[#726d64]">
          <p>© 2026 {siteConfig?.sellerLegalName || "D'furn Modular Systems"} · Made in India</p>
          <p>Pan-India room delivery &amp; setup · 14-point quality check on every piece</p>
        </div>
      </div>

      <TrustPolicyModal
        openTopic={policyTopic}
        onSelectTopic={setPolicyTopic}
        onClose={() => setPolicyTopic(null)}
      />
    </footer>
  );
}
