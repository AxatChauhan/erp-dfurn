'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Mail, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';

const TRUST_BADGES = ['VISA', 'MASTERCARD', 'UPI', 'AMEX', 'B2B GST'];

/**
 * Elevated Floating Footer Card with Oakywood-video slide-up reveal transition (00:37-00:41).
 */
export function FloatingFooterSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [language, setLanguage] = useState<'EN' | 'HI'>('EN');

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
    window.setTimeout(() => setIsVisible(true), 120);
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      toast.error('Please agree to the Terms of service and Privacy policy.');
      return;
    }
    if (!email.trim()) return;
    toast.success('Subscribed! Your 10% welcome & catalog code is on the way.');
    setEmail('');
  };

  return (
    <section
      id="sec-footer"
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

      <div className="relative z-10 max-w-6xl mx-auto flex justify-end mb-4">
        <button
          type="button"
          onClick={replayReveal}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/75 hover:bg-[#FF7700] text-white text-xs font-medium backdrop-blur-sm border border-white/20 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Replay Video Slide-Up Transition</span>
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
              <div>Mon - Sat 9:30 - 19:00 IST</div>
              <div>+91 98200 00000</div>
              <div>
                <a href="#sec-products" className="hover:text-[#FF7700] transition">
                  Contact Form
                </a>
              </div>
              <div>
                <a href="#sec-products" className="hover:text-[#FF7700] transition">
                  WhatsApp
                </a>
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
            <svg viewBox="0 0 64 40" className="h-10 w-auto" aria-label="D'furn Geometric Emblem">
              <path d="M22 4C11 4 4 11.5 4 20s7 16 18 16h10V4H22z" fill="#1E1815" />
              <polygon points="36,4 60,4 36,36" fill="#FF7700" />
            </svg>
          </div>

          <div className="md:text-right">
            <div className="text-lg sm:text-xl font-medium tracking-tight leading-snug text-[#111111]">
              Your space.
              <br />
              Reinvented.
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end pt-2">
          <div className="lg:col-span-6 space-y-6">
            <div className="grid grid-cols-2 gap-6 text-xs text-[#333333]">
              <ul className="space-y-2">
                <li><a href="#sec-products" className="hover:text-[#FF7700] transition">About</a></li>
                <li><a href="#sec-products" className="hover:text-[#FF7700] transition">Catalogue</a></li>
                <li><a href="#sec-rigidity" className="hover:text-[#FF7700] transition">FAQs</a></li>
                <li><a href="#sec-rigidity" className="hover:text-[#FF7700] transition">Shipping &amp; Warranty</a></li>
                <li><a href="/privacy" className="hover:text-[#FF7700] transition">Terms of service</a></li>
                <li><a href="/privacy" className="hover:text-[#FF7700] transition">Privacy policy</a></li>
              </ul>
              <ul className="space-y-2">
                <li><a href="/login" className="hover:text-[#FF7700] transition">D&apos;furn for Business</a></li>
                <li><a href="#sec-shop-look" className="hover:text-[#FF7700] transition">Hospitality Projects</a></li>
                <li><a href="#sec-shop-look" className="hover:text-[#FF7700] transition">Architects &amp; Trade</a></li>
                <li><a href="#sec-products" className="hover:text-[#FF7700] transition">Custom Project</a></li>
                <li><a href="#sec-footer" className="hover:text-[#FF7700] transition">Press Info</a></li>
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
            <div className="text-base font-medium text-[#111111]">Let&apos;s Keep in Touch</div>
            <p className="text-xs text-[#666666]">
              Sign up and get lookbooks, trade swatches, and 10% off your first modular order.
            </p>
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
                placeholder="Enter your email"
                aria-label="Newsletter email address"
                className="flex-1 min-w-0 bg-transparent text-xs outline-none text-[#111111] placeholder:text-[#777777]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-[#FF7700] text-white text-xs font-medium transition cursor-pointer shrink-0"
              >
                Sign Up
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
                I agree to the{' '}
                <a href="/privacy" className="underline hover:text-[#FF7700]">
                  Terms of service
                </a>{' '}
                and{' '}
                <a href="/privacy" className="underline hover:text-[#FF7700]">
                  Privacy policy
                </a>
              </span>
            </label>
          </div>
        </div>
      </footer>
    </section>
  );
}
