'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { D2C_PRIMARY_CATEGORIES } from './showcaseCategories';
import { computeRoomWipeState, getPortraitHeroFocalPosition, selectHeroRooms } from './d2cMotionUtils';
import { CipherText } from './CipherText';
import { CountUpNumber } from './CountUpValue';
import { useShowcase } from './ShowcaseContext';
import { usePhoneLayout, usePortraitPhoneLayout, usePortraitViewport } from './usePhoneLayout';

/**
 * Sticky scroll-driven home hero: walks through Living, Bedroom, Outdoor,
 * Work from Home, and Foyers. Each room transitions from empty to furnished
 * via a crisp horizontal clip-path over-wipe + subtle morph scale settle.
 * Zero middle arched doorway and zero prices inside hero overlays.
 */
export function RoomWipeHero() {
  const { navigateWithOrigin, catalogSpaces } = useShowcase();
  const trackRef = useRef<HTMLElement | null>(null);
  const [state, setState] = useState({ roomIndex: 0, wipeProgress: 0, roomTransitionProgress: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const isPhone = usePhoneLayout();
  const isPortraitPhone = usePortraitPhoneLayout();
  const isPortraitViewport = usePortraitViewport();

  const allRooms = catalogSpaces.length > 0 ? catalogSpaces : D2C_PRIMARY_CATEGORIES;
  const rooms = selectHeroRooms(allRooms, isPhone);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(Boolean(mq?.matches));
    sync();
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      raf = 0;
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const totalScrollable = Math.max(1, rect.height - window.innerHeight);
      const passed = Math.max(0, Math.min(totalScrollable, -rect.top));
      const p = passed / totalScrollable;
      setState(computeRoomWipeState(p, rooms.length));
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [rooms.length]);

  const jumpToRoom = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const totalScrollable = Math.max(1, track.offsetHeight - window.innerHeight);
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    const targetP = (index + 0.65) / rooms.length;
    window.scrollTo({
      top: trackTop + targetP * totalScrollable,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const activeRoom = rooms[state.roomIndex] ?? rooms[0];
  const wipePercent = reducedMotion ? 100 : Math.round(state.wipeProgress * 1000) / 10;
  const clipRight = Math.max(0, 100 - wipePercent);

  const roomLayers = rooms.map((room, idx) => {
    const isCurrent = idx === state.roomIndex;
    const isNext = idx === state.roomIndex + 1 && state.roomTransitionProgress > 0.001;
    const visible = isCurrent || isNext;
    const layerOpacity = isCurrent
      ? 1 - state.roomTransitionProgress * 0.25
      : isNext
        ? state.roomTransitionProgress
        : 0;
    const wipeClip = isCurrent ? `inset(0 ${clipRight.toFixed(1)}% 0 0)` : 'inset(0 100% 0 0)';
    const morphScale = isCurrent ? 1.03 - state.wipeProgress * 0.03 : 1.02;
    const objectPos = isPortraitViewport ? getPortraitHeroFocalPosition(room.slug) : '50% 50%';

    return (
      <div
        key={room.slug}
        aria-hidden={!isCurrent}
        className="absolute inset-0 transition-opacity duration-150"
        style={{
          opacity: visible ? layerOpacity : 0,
          zIndex: isNext ? 2 : isCurrent ? 1 : 0,
          pointerEvents: isCurrent ? 'auto' : 'none',
        }}
      >
        {/* Base EMPTY room */}
        <Image
          src={room.heroEmptyImage}
          alt={`Empty ${room.title.toLowerCase()} space`}
          fill
          priority={idx === 0}
          sizes="100vw"
          className="object-cover"
          style={{ objectPosition: objectPos }}
        />

        {/* Over-wiped FURNISHED room */}
        <div
          data-testid={isCurrent ? 'd2c-hero-wipe-layer' : undefined}
          className="absolute inset-0 overflow-hidden will-change-[clip-path,transform]"
          style={{
            clipPath: wipeClip,
            transform: reducedMotion ? 'none' : `scale(${morphScale.toFixed(4)})`,
          }}
        >
          <Image
            src={room.heroFurnishedImage}
            alt={`Furnished ${room.title.toLowerCase()} with D'furn collection`}
            fill
            priority={idx === 0}
            sizes="100vw"
            className="object-cover"
            style={{ objectPosition: objectPos }}
          />
        </div>

        {/* Subtle wipe edge hairline while wiping */}
        {isCurrent && !reducedMotion && state.wipeProgress > 0.02 && state.wipeProgress < 0.98 ? (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-[#ffffff]/80 shadow-[0_0_16px_rgba(251,247,239,0.7)] pointer-events-none z-10"
            style={{ left: `${wipePercent}%` }}
          />
        ) : null}
      </div>
    );
  });

  return (
    <section
      ref={trackRef}
      data-testid="d2c-room-wipe-hero"
      data-room-count={rooms.length}
      data-mobile-single-category={isPhone ? 'true' : 'false'}
      data-portrait-furniture-stage={isPortraitPhone ? 'true' : 'false'}
      aria-label={isPhone ? `Walk through empty to furnished ${activeRoom.title}` : 'Walk through empty to furnished rooms'}
      className="relative w-full bg-[#141311]"
      style={{ height: isPhone ? '165svh' : `${rooms.length * 105 + 100}svh` }}
    >
      {isPortraitPhone ? (
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#141311] px-5 sm:px-8 pt-[calc(env(safe-area-inset-top)+4.5rem)] pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-3">
          {/* Portrait Top Copy Header (cleanly above stage so furniture stays 100% unobstructed) */}
          <div className="space-y-1.5 text-white shrink-0">
            <div className="flex items-center justify-between gap-2">
              <p
                data-testid="d2c-hero-room-state"
                className="w-fit px-3 py-1 rounded-full bg-white/10 border border-white/18 text-[10.5px] font-medium uppercase tracking-[0.13em] text-white flex items-center gap-1.5"
              >
                <span>{activeRoom.shortLabel}</span>
                <span aria-hidden="true" className="text-white/55">·</span>
                <CipherText
                  text={state.wipeProgress > 0.45 ? 'Furnished' : 'Empty space'}
                  triggerKey={state.wipeProgress > 0.45 ? 'f' : 'e'}
                  durationMs={220}
                />
              </p>

              <span
                data-testid="d2c-hero-furnished-pct"
                className="px-3 py-1 rounded-full bg-white/10 border border-white/18 text-[10.5px] uppercase tracking-[0.08em] text-white font-medium tabular-nums shrink-0"
              >
                {Math.round(wipePercent)}% furnished
              </span>
            </div>

            <h1
              tabIndex={-1}
              data-d2c-page-heading="true"
              className="text-[clamp(1.85rem,7.2vw,2.65rem)] font-medium leading-[0.98] tracking-[-0.04em] focus:outline-none"
            >
              <CipherText text={activeRoom.title} triggerKey={activeRoom.slug} durationMs={320} />
            </h1>

            <p className="text-[12.5px] leading-snug text-white/78 line-clamp-2">
              {activeRoom.description}
            </p>
          </div>

          {/* Un-scrimmed Full-Visibility Architectural Room Stage (frames curved olive sofa, coffee table, side table & rug) */}
          <div
            data-testid="d2c-hero-portrait-viewport"
            className="relative flex-1 min-h-[210px] max-h-[55svh] w-full rounded-2xl overflow-hidden border border-white/15 bg-[#1b1916] shadow-2xl"
          >
            {roomLayers}
          </div>

          {/* Portrait Bottom Single Primary CTA + Room Index Link */}
          <div className="space-y-1.5 shrink-0">
            <div className="flex items-center gap-2">
              <Link
                href={`/showcase/categories/${activeRoom.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateWithOrigin(`/showcase/categories/${activeRoom.slug}`, e.currentTarget);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] h-11 px-4 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-semibold uppercase tracking-[0.08em] transition-colors shadow-lg df-squash-press"
              >
                <span>Explore {activeRoom.title}</span>
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
              </Link>

              <a
                href="#sec-categories"
                className="inline-flex items-center justify-center min-h-[44px] h-11 px-4 rounded-full bg-white/10 border border-white/20 text-white text-[11.5px] font-medium hover:bg-white/20 transition-colors shrink-0"
              >
                <span>All {allRooms.length} rooms</span>
              </a>
            </div>

            <p className="text-center text-[10px] uppercase tracking-[0.12em] text-white/60">
              Scroll to furnish room
            </p>
          </div>
        </div>
      ) : (
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#141311]">
          {/* Stacked room layers */}
          {roomLayers}

          {/* Editorial legibility scrims across left, right rail, and bottom */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-r from-[#141311]/72 via-[#141311]/28 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-l from-[#141311]/62 via-[#141311]/18 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-t from-[#141311]/62 via-transparent to-[#141311]/38"
          />

          {/* Top-left Editorial Copy (no prices!) */}
          <div className="relative z-20 h-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-col justify-between pt-20 sm:pt-24 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-10 [@media(max-height:500px)]:pt-16 [@media(max-height:500px)]:pb-4">
            <div className="max-w-lg space-y-3 sm:space-y-4 [@media(max-height:500px)]:space-y-2 text-[#ffffff]">
              <p
                data-testid="d2c-hero-room-state"
                className="w-fit px-3.5 py-1.5 rounded-full bg-[#141311]/55 backdrop-blur-md border border-white/20 text-[11px] sm:text-[11.5px] font-medium uppercase tracking-[0.14em] text-[#ffffff] flex items-center gap-2 shadow-sm"
              >
                {isPhone ? (
                  <span>{activeRoom.shortLabel}</span>
                ) : (
                  <span>
                    <CountUpNumber value={state.roomIndex + 1} padStart={2} durationMs={260} /> / 0{rooms.length}
                  </span>
                )}
                <span aria-hidden="true" className="text-white/60">·</span>
                <CipherText
                  text={state.wipeProgress > 0.45 ? 'Furnished' : 'Empty space'}
                  triggerKey={state.wipeProgress > 0.45 ? 'f' : 'e'}
                  durationMs={220}
                />
              </p>

              <h1
                tabIndex={-1}
                data-d2c-page-heading="true"
                className="text-[clamp(2.15rem,8.5vw,5.25rem)] [@media(max-height:500px)]:text-[clamp(1.75rem,5vw,2.6rem)] font-medium leading-[0.98] tracking-[-0.04em] focus:outline-none drop-shadow-[0_4px_22px_rgba(0,0,0,0.45)]"
              >
                <CipherText text={activeRoom.title} triggerKey={activeRoom.slug} durationMs={320} />
              </h1>

              <p className="text-[14px] sm:text-[17px] [@media(max-height:500px)]:hidden leading-relaxed text-[#ffffff]/92 max-w-md drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
                {activeRoom.description}
              </p>

              <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/showcase/categories/${activeRoom.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateWithOrigin(`/showcase/categories/${activeRoom.slug}`, e.currentTarget);
                  }}
                  className="inline-flex items-center gap-2.5 min-h-[44px] h-11 sm:h-12 px-5 sm:px-6 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12.5px] sm:text-[13px] font-semibold uppercase tracking-[0.08em] transition-colors shadow-lg df-squash-press"
                >
                  <span>Explore {activeRoom.title}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                </Link>

                {isPhone ? (
                  <a
                    href="#sec-categories"
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-[#141311]/55 backdrop-blur-md border border-white/25 text-white text-[12px] font-medium hover:bg-[#141311]/75 transition-colors"
                  >
                    <span>All {allRooms.length} rooms</span>
                  </a>
                ) : null}
              </div>
            </div>

            <div className="flex items-end justify-between gap-2 sm:gap-4 text-[10.5px] sm:text-[11.5px] tracking-[0.08em] uppercase">
              <span className="px-3 py-1.5 rounded-full bg-[#141311]/52 backdrop-blur-md border border-white/15 text-[#ffffff] shadow-sm">
                {isPhone ? 'Scroll to furnish room' : 'Scroll to furnish each room'}
              </span>
              <span
                data-testid="d2c-hero-furnished-pct"
                className="px-3 py-1.5 rounded-full bg-[#141311]/58 backdrop-blur-md border border-white/20 text-[#ffffff] font-medium tabular-nums shadow-sm shrink-0"
              >
                {Math.round(wipePercent)}% furnished
              </span>
            </div>
          </div>

          {/* Right-edge Room Index Rail (desktop & non-landscape tablet only) */}
          {!isPhone ? (
            <ul
              aria-label="Room index"
              className="hidden md:flex flex-col items-end gap-1 absolute right-6 lg:right-10 top-1/2 -translate-y-1/2 z-30 px-4 py-3 rounded-2xl bg-[#141311]/52 backdrop-blur-md border border-white/18 shadow-xl"
            >
              {rooms.map((room, idx) => {
                const active = idx === state.roomIndex;
                const fill =
                  idx < state.roomIndex
                    ? 1
                    : idx === state.roomIndex
                      ? state.wipeProgress
                      : 0;
                return (
                  <li key={room.slug}>
                    <button
                      type="button"
                      onClick={() => jumpToRoom(idx)}
                      aria-current={active ? 'true' : undefined}
                      className={`flex items-center gap-3 py-1.5 text-[12px] tracking-[0.04em] cursor-pointer transition-colors ${
                        active ? 'text-[#ffffff] font-semibold' : 'text-[#ffffff]/80 hover:text-[#ffffff]'
                      }`}
                    >
                      <span>{room.shortLabel}</span>
                      <span className="relative block h-[2.5px] w-8 rounded-full bg-white/30 overflow-hidden">
                        <span
                          className="block h-full bg-[#FF7700] origin-left"
                          style={{ transform: `scaleX(${fill.toFixed(3)})` }}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      )}
    </section>
  );
}

/**
 * Static non-sticky visual clone of Room 1 used inside InfiniteLoopShell
 * so scrolling past the footer dissolves & loops seamlessly with zero UI pop-in.
 */
export function RoomWipeHeroTopMirror() {
  const { catalogSpaces } = useShowcase();
  const rooms = catalogSpaces.length > 0 ? catalogSpaces : D2C_PRIMARY_CATEGORIES;
  const first = rooms[0];
  return (
    <div className="relative h-[100svh] w-full overflow-hidden bg-[#141311]">
      <Image src={first.heroEmptyImage} alt="" fill sizes="100vw" className="object-cover" />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-r from-[#141311]/72 via-[#141311]/28 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-l from-[#141311]/62 via-[#141311]/18 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-t from-[#141311]/62 via-transparent to-[#141311]/38"
      />
      <div className="relative z-20 h-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-col justify-between pt-24 pb-10 text-[#ffffff]">
        <div className="max-w-lg space-y-4">
          <p className="w-fit px-3.5 py-1.5 rounded-full bg-[#141311]/55 backdrop-blur-md border border-white/20 text-[11.5px] font-medium uppercase tracking-[0.14em] text-[#ffffff] flex items-center gap-2 shadow-sm">
            <span>01 / 05</span>
            <span aria-hidden="true" className="text-white/60">·</span>
            <span>Empty space</span>
          </p>
          <p className="text-[clamp(2.75rem,6vw,5.25rem)] font-medium leading-[0.98] tracking-[-0.04em] drop-shadow-[0_4px_22px_rgba(0,0,0,0.45)]">
            {first.title}
          </p>
          <p className="text-[15px] sm:text-[17px] leading-relaxed text-[#ffffff]/92 max-w-md drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
            {first.description}
          </p>
          <div className="pt-2">
            <span className="inline-flex items-center gap-2.5 h-12 px-6 rounded-full bg-[#FF7700] text-white text-[13px] font-medium uppercase tracking-[0.08em] shadow-lg">
              <span>Explore {first.title}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
          </div>
        </div>

        <div className="flex items-end justify-between gap-4 text-[11.5px] tracking-[0.08em] uppercase">
          <span className="px-3.5 py-1.5 rounded-full bg-[#141311]/52 backdrop-blur-md border border-white/15 text-[#ffffff] shadow-sm">
            Scroll to furnish each room
          </span>
          <span className="px-3.5 py-1.5 rounded-full bg-[#141311]/58 backdrop-blur-md border border-white/20 text-[#ffffff] font-medium tabular-nums shadow-sm">
            0% furnished
          </span>
        </div>
      </div>

      <ul
        aria-hidden="true"
        className="hidden md:flex flex-col items-end gap-1 absolute right-6 lg:right-10 top-1/2 -translate-y-1/2 z-30 px-4 py-3 rounded-2xl bg-[#141311]/52 backdrop-blur-md border border-white/18 shadow-xl"
      >
        {rooms.map((room, idx) => (
          <li key={room.slug} className={`flex items-center gap-3 py-1.5 text-[12px] tracking-[0.04em] ${idx === 0 ? 'text-[#ffffff] font-semibold' : 'text-[#ffffff]/80'}`}>
            <span>{room.shortLabel}</span>
            <span className="relative block h-[2.5px] w-8 rounded-full bg-white/30 overflow-hidden" />
          </li>
        ))}
      </ul>
    </div>
  );
}
