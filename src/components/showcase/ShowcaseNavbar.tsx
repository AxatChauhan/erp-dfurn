'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useShowcase } from './ShowcaseContext';
import { CipherText } from './CipherText';
import { RollingNumber } from './ShowcaseMicroUI';
import { computeNavbarHidden } from './d2cMotionUtils';
import { D2C_MEDIA } from './d2cMediaManifest';
import {
  D2C_PRIMARY_CATEGORIES,
  MEGA_MENU_RANGES,
  type MegaMenuRangeItem,
} from './showcaseCategories';

export interface ShowcaseNavbarProps {
  transparentAtTop?: boolean;
}

export function ShowcaseNavbar({ transparentAtTop = false }: ShowcaseNavbarProps) {
  const {
    bagCount,
    openBag,
    openSearch,
    openAccount,
    user,
    isOverlayOpen,
    navigateWithOrigin,
    introState,
  } = useShowcase();

  const pathname = usePathname();
  const headerRef = useRef<HTMLElement | null>(null);
  const megaTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const prevScrollRef = useRef<number>(0);
  const closeTimerRef = useRef<number | null>(null);

  const [hidden, setHidden] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredRange, setHoveredRange] = useState<MegaMenuRangeItem>(MEGA_MENU_RANGES[0]);

  const hideLogoForIntro = pathname === '/showcase' && introState === 'active';
  void transparentAtTop;

  // Keep sticky sub-bars flush below navbar when visible and flush at top:0 when hidden
  useEffect(() => {
    document.documentElement.style.setProperty('--d2c-nav-h', hidden ? '0px' : '64px');
  }, [hidden]);

  useEffect(() => {
    const syncScroll = () => {
      const y = window.scrollY;
      const prevY = prevScrollRef.current;
      prevScrollRef.current = y;
      const hasKeyboardFocus = Boolean(headerRef.current?.querySelector(':focus-visible'));
      setHidden((prev) =>
        computeNavbarHidden({
          scrollY: y,
          prevScrollY: prevY,
          currentlyHidden: prev,
          overlayOpen: isOverlayOpen || megaOpen || mobileOpen,
          headerFocused: hasKeyboardFocus,
        })
      );
    };

    prevScrollRef.current = window.scrollY;
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, [isOverlayOpen, megaOpen, mobileOpen]);

  useEffect(() => {
    if (!megaOpen && !mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileOpen) {
          setMobileOpen(false);
          mobileTriggerRef.current?.focus();
        }
        if (megaOpen) {
          setMegaOpen(false);
          megaTriggerRef.current?.focus();
        }
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [megaOpen, mobileOpen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const openMega = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMegaOpen(true);
  };

  const scheduleCloseMega = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      if (!headerRef.current?.querySelector('#d2c-mega-menu :focus')) {
        setMegaOpen(false);
      }
    }, 140);
  };

  const isProductsActive =
    pathname.startsWith('/showcase/products') || pathname.startsWith('/showcase/categories');
  const isAboutActive = pathname.startsWith('/showcase/about');

  const handleLinkNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setMegaOpen(false);
    setMobileOpen(false);
    navigateWithOrigin(href, e.currentTarget);
  };

  return (
    <header
      ref={headerRef}
      data-testid="d2c-navbar"
      data-hidden={hidden ? 'true' : 'false'}
      onBlur={(e) => {
        if (!headerRef.current?.contains(e.relatedTarget as Node | null)) {
          setMegaOpen(false);
        }
      }}
      className={`fixed inset-x-0 top-0 z-50 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      <div className="relative z-20 h-16 px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-6 bg-white/95 text-[#141311] border-b border-[#e6e3dd] backdrop-blur-md">
        {/* Left: Real D'furn orange logo + Primary nav */}
        <div className="flex items-center gap-8 lg:gap-12 min-w-0">
          <Link
            href="/showcase"
            onClick={(e) => handleLinkNav(e, '/showcase')}
            data-testid="d2c-navbar-logo"
            aria-label="D'furn Home"
            style={{ opacity: hideLogoForIntro ? 0 : 1 }}
            className="flex items-center shrink-0 transition-opacity duration-300"
          >
            <Image
              src="/logo.png"
              alt="d'furn"
              width={92}
              height={26}
              priority
              className="h-5 sm:h-[22px] w-auto object-contain"
            />
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8 text-[14px] font-medium text-[#141311]">
            <div
              className="relative flex items-center"
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') openMega();
              }}
              onPointerLeave={() => scheduleCloseMega()}
            >
              <button
                ref={megaTriggerRef}
                type="button"
                aria-expanded={megaOpen}
                aria-controls="d2c-mega-menu"
                aria-current={isProductsActive ? 'page' : undefined}
                onClick={() => setMegaOpen((v) => !v)}
                className={`py-2 cursor-pointer transition-colors hover:text-[#FF7700] ${
                  isProductsActive || megaOpen
                    ? 'text-[#FF7700] underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                    : ''
                }`}
              >
                Products
              </button>
            </div>

            <Link
              href="/showcase/about"
              aria-current={isAboutActive ? 'page' : undefined}
              onClick={(e) => handleLinkNav(e, '/showcase/about')}
              className={`py-2 transition-colors hover:text-[#FF7700] ${
                isAboutActive
                  ? 'text-[#FF7700] underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                  : ''
              }`}
            >
              About
            </Link>
          </nav>
        </div>

        {/* Right: Minimal Icons (Search, Account, Cart with RollingNumber) */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            aria-label="Search products"
            data-testid="d2c-nav-search"
            onClick={(e) => {
              setMegaOpen(false);
              setMobileOpen(false);
              openSearch(e.currentTarget);
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-[#f7f6f4] hover:text-[#FF7700]"
          >
            <Search className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={user ? `Account (${user.name})` : 'Account'}
            data-testid="d2c-nav-account"
            onClick={(e) => {
              setMegaOpen(false);
              setMobileOpen(false);
              openAccount(e.currentTarget);
            }}
            className="relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-[#f7f6f4] hover:text-[#FF7700]"
          >
            <User className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
            {user ? (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF7700]"
              />
            ) : null}
          </button>

          <button
            type="button"
            aria-label={`Cart (${bagCount} items)`}
            data-testid="d2c-nav-cart"
            onClick={(e) => {
              setMegaOpen(false);
              setMobileOpen(false);
              openBag(e.currentTarget);
            }}
            className="relative h-9 px-3 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-none">
              <RollingNumber value={bagCount} format="int" />
            </span>
          </button>

          <button
            ref={mobileTriggerRef}
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="d2c-mobile-menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-[#f7f6f4]"
          >
            {mobileOpen ? (
              <X className="w-[19px] h-[19px]" strokeWidth={1.7} aria-hidden="true" />
            ) : (
              <Menu className="w-[19px] h-[19px]" strokeWidth={1.7} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Full-Width White Lujo Mega-Menu with #FF7700 highlights */}
      {megaOpen ? (
        <div
          id="d2c-mega-menu"
          data-testid="d2c-mega-menu"
          onPointerEnter={openMega}
          onPointerLeave={scheduleCloseMega}
          className="df-mega-bridge df-origin-panel df-origin-panel-enter hidden md:block relative z-10 w-full bg-white text-[#141311] border-b border-[#e6e3dd] shadow-[0_24px_60px_-28px_rgba(20,19,17,0.16)]"
        >
          <div className="max-w-[1440px] mx-auto px-8 lg:px-12 py-10 grid grid-cols-12 gap-10">
            <div className="col-span-4 lg:col-span-3 flex flex-col justify-between gap-6">
              <ul className="space-y-2.5 text-[15px] leading-snug">
                {MEGA_MENU_RANGES.map((range) => (
                  <li key={range.slug}>
                    <Link
                      href={`/showcase/categories/${range.categorySlug}?range=${range.slug}`}
                      onMouseEnter={() => setHoveredRange(range)}
                      onFocus={() => setHoveredRange(range)}
                      onClick={(e) =>
                        handleLinkNav(
                          e,
                          `/showcase/categories/${range.categorySlug}?range=${range.slug}`
                        )
                      }
                      className={`inline-block transition-colors ${
                        hoveredRange.slug === range.slug
                          ? 'text-[#FF7700] font-medium underline underline-offset-4 decoration-[#FF7700]'
                          : 'text-[#4b4842] hover:text-[#141311]'
                      }`}
                    >
                      {range.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[#e6e3dd] space-y-2.5">
                <Link
                  href="/showcase/products"
                  onClick={(e) => handleLinkNav(e, '/showcase/products')}
                  className="inline-block text-[14px] font-semibold text-[#141311] hover:text-[#FF7700] transition-colors"
                >
                  Shop all
                </Link>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#726d64]">
                  {D2C_PRIMARY_CATEGORIES.map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/showcase/categories/${cat.slug}`}
                      onClick={(e) => handleLinkNav(e, `/showcase/categories/${cat.slug}`)}
                      className="hover:text-[#FF7700] transition-colors"
                    >
                      {cat.title}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Right two editorial photo cards */}
            <div className="col-span-8 lg:col-span-9 grid grid-cols-2 gap-4 lg:gap-5 max-w-[780px] ml-auto w-full">
              <Link
                href={`/showcase/categories/${hoveredRange.categorySlug}?range=${hoveredRange.slug}`}
                onClick={(e) =>
                  handleLinkNav(
                    e,
                    `/showcase/categories/${hoveredRange.categorySlug}?range=${hoveredRange.slug}`
                  )
                }
                className="group block"
              >
                <div className="relative aspect-[4/4.3] w-full overflow-hidden bg-[#f7f6f4]">
                  <Image
                    key={hoveredRange.previewImage}
                    src={hoveredRange.previewImage}
                    alt={hoveredRange.label}
                    fill
                    sizes="(min-width: 1024px) 360px, 40vw"
                    className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-2.5 text-[14px] font-medium text-[#141311] group-hover:text-[#FF7700] transition-colors">
                  <CipherText
                    text={hoveredRange.label}
                    triggerKey={hoveredRange.slug}
                    durationMs={260}
                  />
                </p>
              </Link>

              <Link
                href="/showcase/about"
                onClick={(e) => handleLinkNav(e, '/showcase/about')}
                className="group block"
              >
                <div className="relative aspect-[4/4.3] w-full overflow-hidden bg-[#141311]">
                  <Image
                    src={D2C_MEDIA.pages.aboutWorkshop}
                    alt="About D'furn workshop"
                    fill
                    sizes="(min-width: 1024px) 360px, 40vw"
                    className="object-cover grayscale contrast-[1.05] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-2.5 text-[14px] font-medium text-[#141311] group-hover:text-[#FF7700] transition-colors">
                  About d&apos;furn
                </p>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Navigation Drawer inside semantic nav */}
      {mobileOpen ? (
        <nav
          id="d2c-mobile-menu"
          aria-label="Primary mobile"
          className="md:hidden bg-white text-[#141311] border-b border-[#e6e3dd] max-h-[calc(100dvh-4rem)] overflow-y-auto px-5 py-6 space-y-6"
        >
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#FF7700] font-semibold">Rooms</p>
            <ul className="space-y-2.5 text-[18px] font-normal">
              {D2C_PRIMARY_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    href={`/showcase/categories/${cat.slug}`}
                    onClick={(e) => handleLinkNav(e, `/showcase/categories/${cat.slug}`)}
                    className="block py-1 hover:text-[#FF7700]"
                  >
                    {cat.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#e6e3dd] space-y-3">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#726d64]">Ranges</p>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-[14px] text-[#4b4842]">
              {MEGA_MENU_RANGES.map((range) => (
                <Link
                  key={range.slug}
                  href={`/showcase/categories/${range.categorySlug}?range=${range.slug}`}
                  onClick={(e) =>
                    handleLinkNav(
                      e,
                      `/showcase/categories/${range.categorySlug}?range=${range.slug}`
                    )
                  }
                  className="hover:text-[#FF7700]"
                >
                  {range.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#e6e3dd] flex items-center gap-6 text-[15px] font-medium">
            <Link href="/showcase/products" onClick={(e) => handleLinkNav(e, '/showcase/products')} className="hover:text-[#FF7700]">
              Shop all
            </Link>
            <Link href="/showcase/about" onClick={(e) => handleLinkNav(e, '/showcase/about')} className="hover:text-[#FF7700]">
              About
            </Link>
            <Link href="/showcase/login" onClick={(e) => handleLinkNav(e, '/showcase/login')} className="hover:text-[#FF7700]">
              {user ? user.name : 'Sign in'}
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
