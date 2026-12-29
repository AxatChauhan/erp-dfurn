'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useShowcase } from './ShowcaseContext';
import { CipherText } from './CipherText';
import { RollingNumber } from './ShowcaseMicroUI';
import { computeNavbarHidden } from './d2cMotionUtils';
import { D2C_MEDIA } from './d2cMediaManifest';
import {
  D2C_PRIMARY_CATEGORIES,
  type PrimaryCategoryMeta,
} from './showcaseCategories';
import { usePhoneLayout } from './usePhoneLayout';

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
    searchOpen,
    accountOpen,
    bagOpen,
    customizeProductId,
    navigateWithOrigin,
    introState,
    catalogSpaces,
  } = useShowcase();

  const spaces = catalogSpaces.length > 0 ? catalogSpaces : D2C_PRIMARY_CATEGORIES;

  const pathname = usePathname();
  const headerRef = useRef<HTMLElement | null>(null);
  const megaTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const prevScrollRef = useRef<number>(0);
  const suppressRevealUntilRef = useRef<number>(0);
  const closeTimerRef = useRef<number | null>(null);

  const [hidden, setHidden] = useState(false);
  const [overHero, setOverHero] = useState(true);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileRoom, setExpandedMobileRoom] = useState<string | null>(spaces[0]?.slug ?? null);
  const isPhone = usePhoneLayout();
  const [hoveredCategory, setHoveredCategory] = useState<PrimaryCategoryMeta>(
    spaces[2] ?? spaces[0]
  );
  const [hoveredRangeSlug, setHoveredRangeSlug] = useState<string>('all');

  const activeRangeItem =
    hoveredRangeSlug !== 'all'
      ? hoveredCategory.ranges.find((r) => r.slug === hoveredRangeSlug) ?? null
      : null;

  const previewCard = activeRangeItem
    ? {
        label: activeRangeItem.label,
        image: activeRangeItem.previewImage ?? hoveredCategory.stripImage,
        href: `/showcase/categories/${hoveredCategory.slug}?range=${activeRangeItem.slug}`,
        key: `${hoveredCategory.slug}-${activeRangeItem.slug}`,
      }
    : {
        label: hoveredCategory.title,
        image: hoveredCategory.stripImage,
        href: `/showcase/categories/${hoveredCategory.slug}`,
        key: `${hoveredCategory.slug}-all`,
      };

  const hideLogoForIntro = pathname === '/showcase' && introState === 'active';
  const userOverlayOpen = searchOpen || accountOpen || bagOpen || Boolean(customizeProductId);
  const atHeroTop = Boolean(
    transparentAtTop && overHero && !megaOpen && !mobileOpen && !userOverlayOpen
  );

  // Keep sticky sub-bars flush below navbar when visible and flush at top:0 when hidden
  useEffect(() => {
    document.documentElement.style.setProperty('--d2c-nav-h', hidden ? '0px' : '64px');
  }, [hidden]);

  useEffect(() => {
    const syncScroll = () => {
      const y = window.scrollY;
      const prevY = prevScrollRef.current;
      prevScrollRef.current = y;
      const heroEl = transparentAtTop
        ? document.querySelector<HTMLElement>('[data-testid="d2c-room-wipe-hero"]')
        : null;
      const pdpSheetEl =
        transparentAtTop && !heroEl
          ? document.querySelector<HTMLElement>('[data-testid="d2c-pdp-sheet"]')
          : null;
      const overTopZone = heroEl
        ? heroEl.getBoundingClientRect().bottom > 72
        : pdpSheetEl
          ? pdpSheetEl.getBoundingClientRect().top > 88
          : y < 720;
      setOverHero(Boolean(transparentAtTop && overTopZone));
      const hasKeyboardFocus = Boolean(headerRef.current?.querySelector(':focus-visible'));
      if (performance.now() < suppressRevealUntilRef.current) {
        setHidden(true);
        return;
      }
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

    const onHideNavbar = () => {
      suppressRevealUntilRef.current = performance.now() + 850;
      setMegaOpen(false);
      setMobileOpen(false);
      setHidden(true);
    };

    prevScrollRef.current = window.scrollY;
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('df-d2c-hide-navbar', onHideNavbar);
    return () => {
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('df-d2c-hide-navbar', onHideNavbar);
    };
  }, [transparentAtTop, isOverlayOpen, megaOpen, mobileOpen]);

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
  const isSetsActive = pathname.startsWith('/showcase/sets');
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
      <div
        className={`relative z-20 h-16 px-4 sm:px-8 lg:px-12 flex items-center justify-between gap-2 sm:gap-6 ${
          hidden ? '' : 'transition-colors duration-300'
        } ${
          atHeroTop
            ? 'bg-gradient-to-b from-[#141311]/55 via-[#141311]/20 to-transparent text-white'
            : 'bg-white/94 backdrop-blur-md text-[#141311]'
        }`}
      >
        {/* Left: Real D'furn orange logo + Primary nav */}
        <div className="flex items-center gap-6 lg:gap-12 min-w-0">
          <Link
            href="/showcase"
            onClick={(e) => handleLinkNav(e, '/showcase')}
            data-testid="d2c-navbar-logo"
            aria-label="D'furn Home"
            style={{ opacity: hideLogoForIntro ? 0 : 1 }}
            className="flex items-center shrink-0"
          >
            <Image
              src="/logo.png"
              alt="d'furn"
              width={92}
              height={26}
              priority
              className={`h-5 sm:h-[22px] w-auto object-contain transition-[filter] duration-300 ${
                atHeroTop ? 'brightness-0 invert drop-shadow-[0_1px_6px_rgba(0,0,0,0.4)]' : ''
              }`}
            />
          </Link>

          <nav
            aria-label="Primary"
            className={`${isPhone ? 'hidden' : 'hidden md:flex'} items-center gap-8 text-[14px] font-medium transition-colors duration-300 ${
              atHeroTop ? 'text-white' : 'text-[#141311]'
            }`}
          >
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
              href="/showcase/sets"
              aria-current={isSetsActive ? 'page' : undefined}
              onClick={(e) => handleLinkNav(e, '/showcase/sets')}
              className={`py-2 transition-colors hover:text-[#FF7700] ${
                isSetsActive
                  ? 'text-[#FF7700] underline underline-offset-[6px] decoration-2 decoration-[#FF7700]'
                  : ''
              }`}
            >
              Sets
            </Link>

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

        {/* Right: Labeled Minimal Actions (Search, Account, Cart with RollingNumber, Menu) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            aria-label="Search products"
            data-testid="d2c-nav-search"
            onClick={(e) => {
              setMegaOpen(false);
              setMobileOpen(false);
              openSearch(e.currentTarget);
            }}
            className={`min-h-[44px] sm:min-h-[38px] px-2.5 lg:px-3 rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors hover:text-[#FF7700] df-squash-press ${
              atHeroTop ? 'hover:bg-white/15 text-white' : 'hover:bg-[#f7f6f4] text-[#141311]'
            }`}
          >
            <Search className="w-[18px] h-[18px]" strokeWidth={1.65} aria-hidden="true" />
            <span className="hidden lg:inline text-[12px] font-medium">Search</span>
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
            className={`relative min-h-[44px] sm:min-h-[38px] px-2.5 lg:px-3 rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors hover:text-[#FF7700] df-squash-press ${
              atHeroTop ? 'hover:bg-white/15 text-white' : 'hover:bg-[#f7f6f4] text-[#141311]'
            }`}
          >
            <User className="w-[18px] h-[18px]" strokeWidth={1.65} aria-hidden="true" />
            <span className="hidden lg:inline text-[12px] font-medium max-w-[84px] truncate">
              {user ? user.name.split(' ')[0] : 'Account'}
            </span>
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
            className={`relative min-h-[44px] sm:min-h-[38px] px-3 rounded-full flex items-center gap-1.5 cursor-pointer transition-colors df-squash-press ${
              atHeroTop
                ? 'bg-white/20 backdrop-blur-md border border-white/25 hover:bg-[#FF7700] hover:border-[#FF7700] text-white'
                : 'bg-[#141311] hover:bg-[#FF7700] text-white'
            }`}
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
            <span className="hidden sm:inline text-[11px] font-medium leading-none">Cart</span>
            <span className="text-[11px] font-semibold leading-none tabular-nums">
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
            className={`${isPhone ? 'flex' : 'md:hidden flex'} min-h-[44px] px-2.5 rounded-full items-center justify-center gap-1.5 cursor-pointer transition-colors df-squash-press ${
              atHeroTop ? 'hover:bg-white/15 text-white' : 'hover:bg-[#f7f6f4] text-[#141311]'
            }`}
          >
            {mobileOpen ? (
              <X className="w-[19px] h-[19px]" strokeWidth={1.65} aria-hidden="true" />
            ) : (
              <Menu className="w-[19px] h-[19px]" strokeWidth={1.65} aria-hidden="true" />
            )}
            <span className="text-[11px] font-medium max-[359px]:sr-only">
              {mobileOpen ? 'Close' : 'Menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Soft downward fade strip contained inside <header> so -translate-y-full hides 100% of it cleanly */}
      {!atHeroTop && !megaOpen && !mobileOpen ? (
        <div
          aria-hidden="true"
          className="df-nav-trailing-fade h-3.5 w-full pointer-events-none"
        />
      ) : null}

      {/* Full-Width White Lujo Mega-Menu */}
      {megaOpen && !isPhone ? (
        <div
          id="d2c-mega-menu"
          data-testid="d2c-mega-menu"
          onPointerEnter={openMega}
          onPointerLeave={scheduleCloseMega}
          className="df-mega-bridge df-origin-panel df-origin-panel-enter hidden md:block relative z-10 w-full bg-white text-[#141311] border-b border-[#e6e3dd] shadow-[0_24px_60px_-28px_rgba(20,19,17,0.16)]"
        >
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-10 lg:py-12 flex items-start justify-between gap-10">
            {/* Left: Two-column category + sub-range index */}
            <div className="flex items-start gap-12 lg:gap-16 shrink-0 pt-0.5">
              {/* Column 1: Primary Categories + Shop all */}
              <div className="w-[168px] lg:w-[188px]">
                <ul className="space-y-2 text-[13.5px] leading-[1.45]">
                  {spaces.map((cat) => {
                    const active = hoveredCategory.slug === cat.slug;
                    return (
                      <li key={cat.slug}>
                        <Link
                          href={`/showcase/categories/${cat.slug}`}
                          onMouseEnter={() => {
                            setHoveredCategory(cat);
                            setHoveredRangeSlug('all');
                          }}
                          onFocus={() => {
                            setHoveredCategory(cat);
                            setHoveredRangeSlug('all');
                          }}
                          onClick={(e) => handleLinkNav(e, `/showcase/categories/${cat.slug}`)}
                          className={`inline-flex items-center transition-colors ${
                            active
                              ? 'text-[#141311] font-medium'
                              : 'text-[#a39e95] hover:text-[#141311]'
                          }`}
                        >
                          {active ? (
                            <span
                              aria-hidden="true"
                              className="inline-block w-3.5 h-px bg-[#141311] mr-2 shrink-0"
                            />
                          ) : null}
                          <span>{cat.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                <div className="pt-6 space-y-2">
                  <Link
                    href="/showcase/products"
                    onClick={(e) => handleLinkNav(e, '/showcase/products')}
                    className="block text-[13.5px] text-[#a39e95] hover:text-[#141311] transition-colors"
                  >
                    Shop all
                  </Link>
                  <Link
                    href="/showcase/sets"
                    onClick={(e) => handleLinkNav(e, '/showcase/sets')}
                    className="block text-[13.5px] text-[#FF7700] font-medium hover:text-[#141311] transition-colors"
                  >
                    Curated sets
                  </Link>
                </div>
              </div>

              {/* Column 2: Sub-ranges of active category */}
              <div className="w-[190px] lg:w-[220px]">
                <ul className="space-y-2 text-[13.5px] leading-[1.45]">
                  <li>
                    <Link
                      href={`/showcase/categories/${hoveredCategory.slug}`}
                      onMouseEnter={() => setHoveredRangeSlug('all')}
                      onFocus={() => setHoveredRangeSlug('all')}
                      onClick={(e) =>
                        handleLinkNav(e, `/showcase/categories/${hoveredCategory.slug}`)
                      }
                      className={`inline-block transition-colors ${
                        hoveredRangeSlug === 'all'
                          ? 'text-[#141311] font-medium'
                          : 'text-[#4b4842] hover:text-[#141311]'
                      }`}
                    >
                      All
                    </Link>
                  </li>
                  {hoveredCategory.ranges.map((range) => {
                    const active = hoveredRangeSlug === range.slug;
                    return (
                      <li key={range.slug}>
                        <Link
                          href={`/showcase/categories/${hoveredCategory.slug}?range=${range.slug}`}
                          onMouseEnter={() => setHoveredRangeSlug(range.slug)}
                          onFocus={() => setHoveredRangeSlug(range.slug)}
                          onClick={(e) =>
                            handleLinkNav(
                              e,
                              `/showcase/categories/${hoveredCategory.slug}?range=${range.slug}`
                            )
                          }
                          className={`inline-block transition-colors ${
                            active
                              ? 'text-[#FF7700] font-medium'
                              : 'text-[#141311] hover:text-[#FF7700]'
                          }`}
                        >
                          {range.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            {/* Right: Two crisp square-editorial photo cards */}
            <div className="grid grid-cols-2 gap-3.5 w-full max-w-[560px] lg:max-w-[650px] ml-auto">
              <Link
                href={previewCard.href}
                onClick={(e) => handleLinkNav(e, previewCard.href)}
                className="group block"
              >
                <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#f7f6f4]">
                  <Image
                    key={previewCard.image}
                    src={previewCard.image}
                    alt={previewCard.label}
                    fill
                    priority
                    sizes="(min-width: 1024px) 320px, 35vw"
                    className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-2.5 text-[13px] font-medium text-[#141311] group-hover:text-[#FF7700] transition-colors">
                  <CipherText
                    text={previewCard.label}
                    triggerKey={previewCard.key}
                    durationMs={240}
                  />
                </p>
              </Link>

              <Link
                href="/showcase/about"
                onClick={(e) => handleLinkNav(e, '/showcase/about')}
                className="group block"
              >
                <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#141311]">
                  <Image
                    src={D2C_MEDIA.pages.aboutWorkshop}
                    alt="About D'furn workshop"
                    fill
                    priority
                    sizes="(min-width: 1024px) 320px, 35vw"
                    className="object-cover grayscale contrast-[1.05] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-2.5 text-[13px] font-medium text-[#141311] group-hover:text-[#FF7700] transition-colors">
                  About d&apos;furn
                </p>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Navigation Drawer inside semantic nav (expandable room accordions, safe-area & scroll-contained) */}
      {mobileOpen ? (
        <nav
          id="d2c-mobile-menu"
          aria-label="Primary mobile"
          className={`${isPhone ? 'block' : 'md:hidden'} bg-white text-[#141311] border-b border-[#e6e3dd] h-[calc(100dvh-4rem)] overscroll-contain overflow-y-auto px-5 py-5 pb-10 df-safe-bottom flex flex-col justify-between gap-6`}
        >
          <div className="space-y-4">
            <button
              type="button"
              onClick={(e) => {
                setMobileOpen(false);
                openSearch(e.currentTarget);
              }}
              className="w-full min-h-[44px] px-4 rounded-full bg-[#f7f6f4] border border-[#e6e3dd] flex items-center gap-2.5 text-[14px] text-[#5c564d] cursor-pointer hover:border-[#141311] transition-colors"
            >
              <Search className="w-4 h-4 text-[#FF7700] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Search sofas, outdoor, desks...</span>
            </button>

            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#FF7700] font-semibold pb-1">
                Rooms &amp; Ranges
              </p>
              <div className="divide-y divide-[#e6e3dd] border-y border-[#e6e3dd]">
                {spaces.map((cat, idx) => {
                  const isExpanded = expandedMobileRoom === cat.slug;
                  return (
                    <div
                      key={cat.slug}
                      style={{ '--stagger-idx': idx } as React.CSSProperties}
                      className="df-stagger-item"
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedMobileRoom((curr) => (curr === cat.slug ? null : cat.slug))
                        }
                        className="w-full min-h-[44px] py-3 flex items-center justify-between gap-3 text-left text-[17px] font-medium text-[#141311] cursor-pointer"
                      >
                        <span>{cat.title}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#726d64] transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-[#FF7700]' : ''
                          }`}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>

                      <div
                        inert={!isExpanded}
                        aria-hidden={!isExpanded}
                        className={`grid transition-[grid-template-rows,opacity,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isExpanded
                            ? 'grid-rows-[1fr] opacity-100 visible pb-3'
                            : 'grid-rows-[0fr] opacity-0 invisible'
                        }`}
                      >
                        <div className="overflow-hidden pl-2 space-y-1.5">
                          <Link
                            href={`/showcase/categories/${cat.slug}`}
                            onClick={(e) => handleLinkNav(e, `/showcase/categories/${cat.slug}`)}
                            className="inline-flex items-center min-h-[44px] text-[14px] font-semibold text-[#141311] hover:text-[#FF7700]"
                          >
                            All {cat.title} &rarr;
                          </Link>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                            {cat.ranges.map((range) => (
                              <Link
                                key={range.slug}
                                href={`/showcase/categories/${cat.slug}?range=${range.slug}`}
                                onClick={(e) =>
                                  handleLinkNav(
                                    e,
                                    `/showcase/categories/${cat.slug}?range=${range.slug}`
                                  )
                                }
                                className="inline-flex items-center min-h-[44px] text-[13.5px] text-[#4b4842] hover:text-[#FF7700]"
                              >
                                {range.label}
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#e6e3dd] grid grid-cols-2 gap-2.5 text-[14px] font-medium">
            <Link
              href="/showcase/products"
              onClick={(e) => handleLinkNav(e, '/showcase/products')}
              className="min-h-[44px] px-4 rounded-full bg-[#FF7700] text-white flex items-center justify-center font-semibold"
            >
              Shop all
            </Link>
            <Link
              href="/showcase/sets"
              onClick={(e) => handleLinkNav(e, '/showcase/sets')}
              className="min-h-[44px] px-4 rounded-full border border-[#141311] text-[#141311] flex items-center justify-center"
            >
              Curated sets
            </Link>
            <Link
              href="/showcase/about"
              onClick={(e) => handleLinkNav(e, '/showcase/about')}
              className="min-h-[44px] px-3 flex items-center text-[#4b4842] hover:text-[#FF7700]"
            >
              About D&apos;furn
            </Link>
            <Link
              href={user ? '/showcase/account' : '/showcase/login'}
              onClick={(e) => handleLinkNav(e, user ? '/showcase/account' : '/showcase/login')}
              className="min-h-[44px] px-3 flex items-center text-[#4b4842] hover:text-[#FF7700]"
            >
              {user ? user.name : 'Sign in'}
            </Link>
            <Link
              href="/showcase/help"
              onClick={(e) => handleLinkNav(e, '/showcase/help')}
              className="min-h-[44px] px-3 flex items-center text-[#4b4842] hover:text-[#FF7700]"
            >
              Help &amp; Support
            </Link>
            <Link
              href="/showcase/dealer"
              onClick={(e) => handleLinkNav(e, '/showcase/dealer')}
              className="min-h-[44px] px-3 flex items-center text-[#4b4842] hover:text-[#FF7700]"
            >
              Dealer &amp; Trade
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
