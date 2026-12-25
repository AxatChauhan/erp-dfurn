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
  type PrimaryCategoryMeta,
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
        className={`relative z-20 h-16 px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-6 ${
          hidden ? '' : 'transition-colors duration-300'
        } ${
          atHeroTop
            ? 'bg-gradient-to-b from-[#141311]/55 via-[#141311]/20 to-transparent text-white'
            : 'bg-white/94 backdrop-blur-md text-[#141311]'
        }`}
      >
        {/* Left: Real D'furn orange logo + Primary nav */}
        <div className="flex items-center gap-8 lg:gap-12 min-w-0">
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
            className={`hidden md:flex items-center gap-8 text-[14px] font-medium transition-colors duration-300 ${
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
            className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:text-[#FF7700] ${
              atHeroTop ? 'hover:bg-white/15 text-white' : 'hover:bg-[#f7f6f4] text-[#141311]'
            }`}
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
            className={`relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:text-[#FF7700] ${
              atHeroTop ? 'hover:bg-white/15 text-white' : 'hover:bg-[#f7f6f4] text-[#141311]'
            }`}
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
            className={`relative h-9 px-3 rounded-full flex items-center gap-1.5 cursor-pointer transition-colors ${
              atHeroTop
                ? 'bg-white/20 backdrop-blur-md border border-white/25 hover:bg-[#FF7700] hover:border-[#FF7700] text-white'
                : 'bg-[#141311] hover:bg-[#FF7700] text-white'
            }`}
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
            className={`md:hidden w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              atHeroTop ? 'hover:bg-white/15 text-white' : 'hover:bg-[#f7f6f4] text-[#141311]'
            }`}
          >
            {mobileOpen ? (
              <X className="w-[19px] h-[19px]" strokeWidth={1.7} aria-hidden="true" />
            ) : (
              <Menu className="w-[19px] h-[19px]" strokeWidth={1.7} aria-hidden="true" />
            )}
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
      {megaOpen ? (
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
              {spaces.map((cat) => (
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

          <div className="pt-4 border-t border-[#e6e3dd] flex flex-wrap items-center gap-6 text-[15px] font-medium">
            <Link href="/showcase/products" onClick={(e) => handleLinkNav(e, '/showcase/products')} className="hover:text-[#FF7700]">
              Shop all
            </Link>
            <Link href="/showcase/sets" onClick={(e) => handleLinkNav(e, '/showcase/sets')} className="hover:text-[#FF7700]">
              Sets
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
