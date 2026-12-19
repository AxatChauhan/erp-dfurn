'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { D2C_PRIMARY_CATEGORIES, MEGA_MENU_RANGES } from './showcaseCategories';
import { useShowcase } from './ShowcaseContext';

export function D2cFooter() {
  const { replayIntro, navigateWithOrigin } = useShowcase();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setEmail('');
    toast.success('Subscribed to D\'furn releases and material notes.');
  };

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigateWithOrigin(href, e.currentTarget);
  };

  return (
    <footer
      data-testid="d2c-footer"
      className="bg-[#141311] text-[#fbf7ef] px-5 sm:px-8 lg:px-12 pt-16 sm:pt-20 pb-12"
    >
      <div className="max-w-[1440px] mx-auto space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Brand + Newsletter */}
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[28px] font-semibold tracking-[-0.045em] leading-none">
              d&apos;furn
            </p>
            <p className="text-[15px] leading-relaxed text-[#fbf7ef]/72 max-w-sm">
              Architectural indoor and all-weather outdoor furniture crafted to order in our own Indian workshop.
            </p>
            <form onSubmit={handleSubscribe} className="max-w-sm space-y-2" noValidate>
              <label htmlFor="d2c-footer-email" className="block text-[11px] uppercase tracking-[0.12em] text-[#fbf7ef]/60">
                Journal &amp; new weaves
              </label>
              <div className="flex items-center border-b border-[#fbf7ef]/35 focus-within:border-[#fbf7ef] pb-2 gap-3">
                <input
                  id="d2c-footer-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="you@domain.com"
                  className="w-full bg-transparent text-[14px] text-[#fbf7ef] placeholder:text-[#fbf7ef]/40 focus:outline-none"
                />
                <button
                  type="submit"
                  className="text-[12px] uppercase tracking-[0.1em] text-[#fbf7ef] hover:opacity-70 flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <span>Join</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              {error ? <p className="text-[12px] text-[#f3cfc2]">{error}</p> : null}
            </form>
          </div>

          {/* Columns */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-10 text-[14px]">
            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#fbf7ef]/50">Rooms</p>
              <ul className="space-y-2 text-[#fbf7ef]/82">
                {D2C_PRIMARY_CATEGORIES.map((cat) => (
                  <li key={cat.slug}>
                    <Link
                      href={`/showcase/categories/${cat.slug}`}
                      onClick={(e) => handleNav(e, `/showcase/categories/${cat.slug}`)}
                      className="hover:text-[#fbf7ef] transition-colors"
                    >
                      {cat.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#fbf7ef]/50">Ranges</p>
              <ul className="space-y-2 text-[#fbf7ef]/82">
                {MEGA_MENU_RANGES.slice(0, 6).map((range) => (
                  <li key={range.slug}>
                    <Link
                      href={`/showcase/categories/${range.categorySlug}?range=${range.slug}`}
                      onClick={(e) =>
                        handleNav(e, `/showcase/categories/${range.categorySlug}?range=${range.slug}`)
                      }
                      className="hover:text-[#fbf7ef] transition-colors"
                    >
                      {range.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#fbf7ef]/50">Studio</p>
              <ul className="space-y-2 text-[#fbf7ef]/82">
                <li>
                  <Link href="/showcase/products" onClick={(e) => handleNav(e, '/showcase/products')} className="hover:text-[#fbf7ef]">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/about" onClick={(e) => handleNav(e, '/showcase/about')} className="hover:text-[#fbf7ef]">
                    About D&apos;furn
                  </Link>
                </li>
                <li>
                  <Link href="/showcase/login" onClick={(e) => handleNav(e, '/showcase/login')} className="hover:text-[#fbf7ef]">
                    Sign in
                  </Link>
                </li>
                <li className="pt-2">
                  <button
                    type="button"
                    data-testid="d2c-replay-intro"
                    onClick={replayIntro}
                    className="inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.08em] text-[#fbf7ef]/75 hover:text-[#fbf7ef] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Replay intro</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-[#fbf7ef]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12px] text-[#fbf7ef]/55">
          <p>© 2026 D&apos;furn Modular Systems · Made in India</p>
          <p>Pan-India white-glove delivery · Preview pricing &amp; specs pending final catalogue sign-off</p>
        </div>
      </div>
    </footer>
  );
}
