'use client';

import React, { Suspense, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { D2C_MEDIA } from './d2cMediaManifest';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { CipherText } from './CipherText';
import { DetailListSkeleton } from './ShowcaseSkeletons';
import { useShowcase } from './ShowcaseContext';

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const nextHref = searchParams.get('next') || '/showcase/account';

  const { user, setAuthenticatedUser, signOut } = useShowcase();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [step, setStep] = useState<'mobile' | 'otp'>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = mobile.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (mode === 'signup' && name.trim().length < 2) {
      setError('Enter your name to create an account.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/showcase/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: digits, purpose: 'sign_in' }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        devOtpHint?: string;
      };
      if (!res.ok) {
        setError(json.error || 'Could not send OTP right now.');
        return;
      }
      setDevOtpHint(json.devOtpHint ?? null);
      setStep('otp');
      toast.success(`6-digit OTP sent to +91 ${digits}`);
    } catch {
      setError('Network error while sending OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = mobile.replace(/\D/g, '').slice(-10);
    const code = otp.replace(/\D/g, '');
    if (code.length !== 6) {
      setError('Enter the 6-digit OTP sent to your mobile.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/showcase/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: digits,
          otp: code,
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(email.trim() ? { email: email.trim() } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        customer?: { name: string; email: string; mobile: string };
      };
      if (!res.ok || !json.customer) {
        setError(json.error || 'Invalid or expired OTP.');
        return;
      }
      setAuthenticatedUser({
        name: json.customer.name || "D'furn Member",
        email: json.customer.email || '',
        mobile: json.customer.mobile,
        signedInAt: Date.now(),
      });
      toast.success(`Welcome, ${json.customer.name || digits}`);
      router.push(nextHref);
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <main id="d2c-main-content">
        <section className="pt-16 min-h-[100svh] grid grid-cols-1 lg:grid-cols-12">
          <div className="hidden lg:block lg:col-span-6 relative bg-[#141311] min-h-[520px]">
            <Image
              src={D2C_MEDIA.pages.loginEditorial}
              alt="Serene sunlit architectural interior"
              fill
              priority
              sizes="50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            <div className="absolute bottom-10 left-10 text-white space-y-3 max-w-sm">
              <div className="inline-flex items-center px-3.5 py-2 rounded-full bg-white">
                <Image
                  src="/logo.png"
                  alt="d'furn"
                  width={92}
                  height={26}
                  className="h-5 w-auto object-contain"
                />
              </div>
              <p className="text-[14px] text-white/88 leading-relaxed">
                Track custom builds from weldshop to installation, download GST tax invoices, and manage saved addresses.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-center justify-center px-6 sm:px-12 py-16">
            <div className="w-full max-w-md space-y-8">
              {user ? (
                <div className="space-y-6">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#7c766d]">Signed in</p>
                  <h1
                    tabIndex={-1}
                    data-d2c-page-heading="true"
                    className="text-[32px] font-normal tracking-[-0.03em] focus:outline-none"
                  >
                    <CipherText text={`Welcome back, ${user.name}`} durationMs={300} />
                  </h1>
                  <p className="text-[15px] text-[#5a564f]">
                    {user.mobile ? `+91 ${user.mobile}` : user.email}
                  </p>
                  <div className="flex gap-3 pt-2">
                    <Link
                      href="/showcase/account"
                      className="flex-1 h-11 rounded-full bg-[#141311] text-white text-[12px] font-medium uppercase tracking-[0.08em] flex items-center justify-center"
                    >
                      My Account &amp; Orders
                    </Link>
                    <button
                      type="button"
                      onClick={signOut}
                      className="flex-1 h-11 rounded-full border border-[#141311] text-[#141311] text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    <div className="inline-flex gap-6 border-b border-[#e6e3dd] w-full text-[13px]">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setError('');
                        }}
                        className={`pb-3 cursor-pointer transition-colors ${
                          mode === 'signin'
                            ? 'text-[#FF7700] font-semibold border-b-2 border-[#FF7700] -mb-px'
                            : 'text-[#726d64] hover:text-[#141311]'
                        }`}
                      >
                        Sign in with OTP
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup');
                          setError('');
                        }}
                        className={`pb-3 cursor-pointer transition-colors ${
                          mode === 'signup'
                            ? 'text-[#FF7700] font-semibold border-b-2 border-[#FF7700] -mb-px'
                            : 'text-[#726d64] hover:text-[#141311]'
                        }`}
                      >
                        Create account
                      </button>
                    </div>

                    <h1
                      tabIndex={-1}
                      data-d2c-page-heading="true"
                      className="text-[32px] font-normal tracking-[-0.03em] pt-2 focus:outline-none"
                    >
                      <CipherText
                        text={mode === 'signin' ? "Sign in to D'furn" : 'Create your account'}
                        triggerKey={`${mode}-${step}`}
                        durationMs={260}
                      />
                    </h1>
                  </div>

                  {step === 'mobile' ? (
                    <form onSubmit={handleSendOtp} className="space-y-5" noValidate>
                      {mode === 'signup' ? (
                        <>
                          <div className="space-y-1">
                            <label htmlFor="d2c-login-name" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                              Full name
                            </label>
                            <input
                              id="d2c-login-name"
                              type="text"
                              autoComplete="name"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              placeholder="Aarav Mehta"
                              className="w-full min-h-[44px] h-11 bg-transparent border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-base sm:text-[15px]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="d2c-login-email" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                              Email address (optional, for PDF invoices)
                            </label>
                            <input
                              id="d2c-login-email"
                              type="email"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@domain.com"
                              className="w-full min-h-[44px] h-11 bg-transparent border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-base sm:text-[15px]"
                            />
                          </div>
                        </>
                      ) : null}

                      <div className="space-y-1">
                        <label htmlFor="d2c-login-mobile" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                          10-Digit Mobile Number (India +91)
                        </label>
                        <input
                          id="d2c-login-mobile"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel"
                          value={mobile}
                          onChange={(e) => {
                            setMobile(e.target.value);
                            if (error) setError('');
                          }}
                          aria-invalid={Boolean(error)}
                          placeholder="98765 43210"
                          className="w-full min-h-[44px] h-11 bg-transparent border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-base sm:text-[15px]"
                        />
                      </div>

                      {error ? <p className="text-[12px] text-[#E74C3C]">{error}</p> : null}

                      <button
                        type="submit"
                        disabled={busy}
                        data-testid="d2c-login-submit"
                        className="w-full min-h-[44px] h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] disabled:opacity-60 text-white text-[13px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors mt-2 df-squash-press"
                      >
                        {busy ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-5" noValidate>
                      <div className="space-y-1">
                        <label htmlFor="d2c-login-otp" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                          Enter 6-Digit OTP sent to +91 {mobile.replace(/\D/g, '').slice(-10)}
                        </label>
                        <input
                          id="d2c-login-otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otp}
                          onChange={(e) => {
                            setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                            if (error) setError('');
                          }}
                          aria-invalid={Boolean(error)}
                          placeholder="6-digit OTP"
                          className="w-full min-h-[44px] h-11 bg-transparent border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-[18px] tracking-[0.25em] font-mono"
                        />
                      </div>

                      {devOtpHint ? (
                        <div className="p-3 rounded bg-[#fff4eb] border border-[#FF7700]/40 text-[12px] text-[#141311]">
                          Dev sandbox OTP (MSG91 not set): <strong className="font-mono">{devOtpHint}</strong>
                        </div>
                      ) : null}

                      {error ? <p className="text-[12px] text-[#E74C3C]">{error}</p> : null}

                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setStep('mobile');
                            setOtp('');
                            setError('');
                          }}
                          className="min-h-[44px] px-5 h-12 rounded-full border border-[#cfc7b8] text-[12px] uppercase tracking-[0.08em] cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          data-testid="d2c-verify-otp-submit"
                          className="flex-1 min-h-[44px] h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] disabled:opacity-60 text-white text-[13px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors df-squash-press"
                        >
                          {busy ? 'Verifying...' : 'Verify & Sign in'}
                        </button>
                      </div>
                    </form>
                  )}

                  <p className="text-[12px] text-[#7c766d]">
                    Verified mobile sessions sync directly with your D&apos;furn orders, invoices, and installation slots.
                  </p>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <D2cFooter />
    </div>
  );
}

export function LoginClient() {
  return (
    <Suspense fallback={<DetailListSkeleton />}>
      <LoginInner />
    </Suspense>
  );
}
