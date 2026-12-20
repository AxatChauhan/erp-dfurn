'use client';

import React, { Suspense, useState } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { InfiniteLoopShell } from './InfiniteLoopShell';
import { CipherText } from './CipherText';
import { useShowcase } from './ShowcaseContext';

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';

  const { user, signIn, signUp, signOut } = useShowcase();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && name.trim().length < 2) {
      setError('Enter your name to create an account.');
      return;
    }
    setError('');
    if (mode === 'signup') {
      signUp(name.trim(), cleanEmail);
    } else {
      signIn(cleanEmail);
    }
    router.push('/showcase');
  };

  const topMirror = (
    <div className="h-[72svh] bg-white flex items-center justify-center text-[#141311]">
      <Image src="/logo.png" alt="" width={110} height={32} className="h-8 w-auto object-contain" />
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />

      <InfiniteLoopShell topBand={topMirror} footer={<D2cFooter />}>
        <section className="pt-16 min-h-[calc(100svh-4rem)] grid grid-cols-1 lg:grid-cols-12">
          {/* Editorial left photo */}
          <div className="hidden lg:block lg:col-span-6 relative bg-[#141311] min-h-[680px]">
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
                Save custom swatches, track room builds, and return to curated collections anytime.
              </p>
            </div>
          </div>

          {/* Auth form right */}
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
                  <p className="text-[15px] text-[#5a564f]">{user.email}</p>
                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => router.push('/showcase/products')}
                      className="flex-1 h-11 rounded-full bg-[#141311] text-[#ffffff] text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer"
                    >
                      Browse products
                    </button>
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
                        Sign in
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
                        text={mode === 'signin' ? 'Sign in to D\'furn' : 'Create your account'}
                        triggerKey={mode}
                        durationMs={280}
                      />
                    </h1>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                    {mode === 'signup' ? (
                      <div className="space-y-1">
                        <label htmlFor="d2c-login-name" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                          Full name
                        </label>
                        <input
                          id="d2c-login-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Aarav Mehta"
                          className="w-full h-11 bg-transparent border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-[15px]"
                        />
                      </div>
                    ) : null}

                    <div className="space-y-1">
                      <label htmlFor="d2c-login-email" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                        Email address
                      </label>
                      <input
                        id="d2c-login-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full h-11 bg-transparent border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-[15px]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="d2c-login-password" className="text-[11px] uppercase tracking-[0.12em] text-[#7c766d]">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="d2c-login-password"
                          type={showPw ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full h-11 pr-10 bg-transparent border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-[15px]"
                        />
                        <button
                          type="button"
                          aria-label={showPw ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPw((v) => !v)}
                          className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-[#5a564f] hover:text-[#141311] cursor-pointer"
                        >
                          {showPw ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </button>
                      </div>
                    </div>

                    {error ? <p className="text-[12px] text-[#9e3f2d]">{error}</p> : null}

                    <button
                      type="submit"
                      data-testid="d2c-login-submit"
                      className="w-full h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors mt-2"
                    >
                      {mode === 'signin' ? 'Sign in' : 'Create account'}
                    </button>
                  </form>

                  <p className="text-[12px] text-[#7c766d]">
                    Frontend preview: sign-in state is stored locally in this browser session until backend authentication is connected.
                  </p>
                </>
              )}
            </div>
          </div>
        </section>
      </InfiniteLoopShell>
    </div>
  );
}

export function LoginClient() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#ffffff]" />}>
      <LoginInner />
    </Suspense>
  );
}
