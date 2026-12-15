'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useShowcase } from './ShowcaseContext';

export interface ShowcaseNavbarProps {
  variant?: 'overlay' | 'solid';
}

const NAV_LINKS = [
  { label: 'Products', href: '/showcase/products' },
  { label: 'Engineering', href: '/showcase#sec-rigidity' },
  { label: 'Shop the Look', href: '/showcase#sec-shop-look' },
  { label: 'Studios', href: '/showcase#sec-footer' },
];

export function ShowcaseNavbar({ variant = 'overlay' }: ShowcaseNavbarProps) {
  const { bagItems, openBag, searchQuery, setSearchQuery, introState } = useShowcase();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const hideLogoForIntro = pathname === '/showcase' && introState !== 'done';

  useLayoutEffect(() => {
    return () => setMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pathname === '/showcase') {
      document.getElementById('sec-products')?.scrollIntoView({ behavior: 'smooth' });
    } else if (pathname !== '/showcase/products') {
      router.push('/showcase/products');
    }
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={`relative z-30 px-4 sm:px-8 max-w-7xl w-full mx-auto ${
        variant === 'overlay' ? 'pt-5' : 'pt-4 pb-2'
      }`}
    >
      <div
        className={`backdrop-blur-md text-[#18181B] rounded-full px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 border ${
          variant === 'overlay'
            ? 'bg-white/92 shadow-lg border-white/60'
            : 'bg-white/95 shadow-sm border-black/10'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="md:hidden w-8 h-8 rounded-full bg-[#F4F3ED] hover:bg-black hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <nav
            aria-label="Primary showcase navigation"
            className="hidden md:flex items-center gap-5 text-xs font-medium text-[#333333]"
          >
            {NAV_LINKS.map((item) => {
              const isActive =
                item.href === '/showcase/products' && pathname.startsWith('/showcase/products');
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`transition ${
                    isActive ? 'text-[#FF7700] font-semibold' : 'hover:text-[#FF7700]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <Link
          href="/showcase"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center shrink-0"
          aria-label="d'furn home"
        >
          <Image
            data-testid="showcase-navbar-logo"
            src="/logo.png"
            alt="d'furn"
            width={92}
            height={26}
            quality={80}
            className={`h-5 sm:h-6 w-auto object-contain transition-opacity duration-150 ${
              hideLogoForIntro ? 'opacity-0' : 'opacity-100'
            }`}
          />
        </Link>

        <div className="flex items-center gap-2.5">
          <form onSubmit={handleSearchSubmit} className="hidden sm:block">
            <label className="flex items-center gap-2 bg-[#F4F3ED] px-3 py-1.5 rounded-full text-xs text-[#666666] focus-within:ring-1 focus-within:ring-black/30">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sofas, outdoor..."
                aria-label="Search showcase products"
                className="bg-transparent text-xs text-[#111111] placeholder:text-[#666666] outline-none w-36 lg:w-44"
              />
            </label>
          </form>

          <button
            type="button"
            onClick={openBag}
            aria-label={`Open quote bag (${bagItems.length} items)`}
            className="px-3.5 py-1.5 rounded-full bg-black text-white text-xs font-medium hover:bg-[#FF7700] transition cursor-pointer flex items-center gap-1.5"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag</span>
            <span
              data-testid="hero-bag-count"
              className="px-1.5 py-0.5 rounded-full bg-white/20 text-[11px] leading-none tabular-nums"
            >
              {bagItems.length}
            </span>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          data-testid="mobile-nav-drawer"
          className="md:hidden mt-2 bg-white/95 backdrop-blur-md text-[#18181B] rounded-2xl p-4 shadow-xl border border-black/10 space-y-3"
        >
          <form onSubmit={handleSearchSubmit}>
            <label className="flex items-center gap-2 bg-[#F4F3ED] px-3 py-2 rounded-full text-xs text-[#666666] focus-within:ring-1 focus-within:ring-black/30">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sofas, chairs, tables..."
                aria-label="Search showcase products mobile"
                className="flex-1 bg-transparent text-xs text-[#111111] placeholder:text-[#666666] outline-none"
              />
            </label>
          </form>
          <nav aria-label="Mobile showcase navigation" className="grid grid-cols-2 gap-2 text-xs font-medium">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#FF7700] hover:text-white transition"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
