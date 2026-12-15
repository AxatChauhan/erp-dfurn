'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Mail, Play, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { EN_HI_COPY } from './showcaseData';
import { useShowcase } from './ShowcaseContext';

const TRUST_BADGES = ['VISA', 'MASTERCARD', 'UPI', 'AMEX', 'B2B GST'];

/**
 * Elevated Floating Footer Card with Oakywood-video slide-up reveal transition (00:37-00:41).
 */
export function FloatingFooterSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const replayTimeoutRef = useRef<number | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(true);
  const { language, setLanguage, replayIntro } = useShowcase();
  const copy = EN_HI_COPY[language];

  useEffect(() => {
    return () => {
      if (replayTimeoutRef.current !== null) {
        window.clearTimeout(replayTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      const rafId = window.requestAnimationFrame(() => setIsVisible(true));
      return () => window.cancelAnimationFrame(rafId);
    }

    const node = sectionRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { threshold: 0.12 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const replayReveal = () => {
    setIsVisible(false);
    if (replayTimeoutRef.current !== null) {
      window.clearTimeout(replayTimeoutRef.current);
    }
    replayTimeoutRef.current = window.setTimeout(() => setIsVisible(true), 120);
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      toast.error(copy.toastAgreeError);
      return;
    }
    if (!email.trim()) return;
    toast.success(copy.toastSubscribeSuccess);
    setEmail('');
  };

  return (
    <section
      id="sec-footer"
      data-showcase-footer="true"
      ref={sectionRef}
      className="relative overflow-hidden bg-[#1D1B18] pt-16 sm:pt-28 pb-10 px-4 sm:px-10"
    >
      <Image
        src="/showcase/shop-look-living.jpg"
        alt="Architectural living room interior backdrop"
        fill
        quality={80}
        sizes="100vw"
        className="object-cover object-center opacity-80"
      />
      <div className="absolute inset-0 bg-black/25 pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto flex flex-wrap justify-end gap-2 mb-4">
        <button
          type="button"
          onClick={replayIntro}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/75 hover:bg-[#FF7700] text-white text-xs font-medium backdrop-blur-sm border border-white/20 transition cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{copy.replayIntro}</span>
        </button>
        <button
          type="button"
          onClick={replayReveal}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/75 hover:bg-[#FF7700] text-white text-xs font-medium backdrop-blur-sm border border-white/20 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{copy.replayTransition}</span>
        </button>
      </div>

      <footer
        data-testid="floating-footer-card"
        className={`relative z-10 max-w-6xl mx-auto bg-white text-[#18181B] rounded-sm shadow-2xl p-6 sm:p-12 space-y-10 transition-all duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 motion-reduce:opacity-100 ${
          isVisible ? 'translate-y-0 opacity-100 is-visible' : 'translate-y-28 opacity-0'
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <div className="space-y-3">
            <div className="text-xl font-semibold tracking-tight text-[#111111]">d&apos;furn.</div>
            <div className="text-xs text-[#666666] space-y-1">
              <div>{copy.hours}</div>
              <div>+91 98200 00000</div>
              <div>
                <Link href="/showcase#sec-products" className="hover:text-[#FF7700] transition">
                  {copy.contactForm}
                </Link>
              </div>
              <div>
                <Link href="/showcase#sec-products" className="hover:text-[#FF7700] transition">
                  {copy.whatsapp}
                </Link>
              </div>
            </div>
            <div className="pt-2 text-xs font-medium flex items-center gap-2">
              {(['EN', 'HI'] as const).map((lang, idx) => (
                <React.Fragment key={lang}>
                  {idx > 0 && <span className="text-[#CCCCCC]">|</span>}
                  <button
                    type="button"
                    aria-pressed={language === lang}
                    onClick={() => setLanguage(lang)}
                    className={`cursor-pointer ${
                      language === lang ? 'text-black font-semibold' : 'text-[#888888]'
                    }`}
                  >
                    {lang}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex justify-start md:justify-center items-center py-2">
            <Image
              src="/logo.png"
              alt="d'furn"
              width={140}
              height={40}
              quality={80}
              className="h-8 sm:h-10 w-auto object-contain"
            />
          </div>

          <div className="md:text-right">
            <div className="text-lg sm:text-xl font-medium tracking-tight leading-snug text-[#111111]">
              {copy.taglineLine1}
              <br />
              {copy.taglineLine2}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end pt-2">
          <div className="lg:col-span-6 space-y-6">
            <div className="grid grid-cols-2 gap-6 text-xs text-[#333333]">
              <ul className="space-y-2">
                {copy.linksLeft.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className="hover:text-[#FF7700] transition">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className="space-y-2">
                {copy.linksRight.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className="hover:text-[#FF7700] transition">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {TRUST_BADGES.map((badge) => (
                <span
                  key={badge}
                  className="px-2 py-0.5 border border-black/15 rounded text-[10px] font-semibold text-[#444444]"
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <div className="text-base font-medium text-[#111111]">{copy.keepInTouch}</div>
            <p className="text-xs text-[#666666]">{copy.newsletterSub}</p>
            <form
              onSubmit={handleSubscribe}
              className="flex items-center bg-[#F4F3ED] rounded-full p-1 border border-black/10"
            >
              <Mail className="w-4 h-4 ml-3 mr-2 text-[#777777] shrink-0" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={copy.emailPlaceholder}
                aria-label={copy.newsletterAria}
                className="flex-1 min-w-0 bg-transparent text-xs outline-none text-[#111111] placeholder:text-[#777777]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-[#FF7700] text-white text-xs font-medium transition cursor-pointer shrink-0"
              >
                {copy.signUp}
              </button>
            </form>
            <label className="flex items-center gap-2 text-[11px] text-[#666666] cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="accent-black"
              />
              <span>
                {copy.agreePrefix}{' '}
                <Link href="/privacy" className="underline hover:text-[#FF7700]">
                  {copy.terms}
                </Link>{' '}
                {copy.andWord}{' '}
                <Link href="/privacy" className="underline hover:text-[#FF7700]">
                  {copy.privacy}
                </Link>
              </span>
            </label>
          </div>
        </div>
      </footer>
    </section>
  );
}
