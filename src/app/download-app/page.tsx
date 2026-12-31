'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Smartphone,
  Download,
  ShieldCheck,
  Copy,
  Check,
  LayoutGrid,
  FileText,
  Camera,
  Bell,
  Share2,
} from 'lucide-react';

interface ApkMeta {
  available: boolean;
  source: string;
  filename: string;
  sizeBytes?: number;
  sizeMb?: string;
  version: string;
  cloudUrl?: string | null;
}

const INSTALL_STEPS = [
  {
    title: 'Download the APK in Chrome',
    body: (
      <>
        Tap <strong className="font-semibold text-[#000000]">Download Android APK</strong> above in Chrome on your phone. If Chrome shows a file warning, tap <strong className="font-semibold text-[#000000]">Download anyway</strong>.
      </>
    ),
  },
  {
    title: 'Allow Installation & Install',
    body: (
      <>
        Open{' '}
        <code className="inline-block whitespace-nowrap rounded-md border border-[#E5DFD3] bg-[#F4F3ED] px-1.5 py-0.5 font-mono text-[11.5px] text-[#000000]">
          dfurn-field-crm.apk
        </code>{' '}
        from downloads. If prompted, tap <strong className="font-semibold text-[#000000]">Settings</strong>, enable <strong className="font-semibold text-[#000000]">Allow from this source</strong>, then tap <strong className="font-semibold text-[#000000]">Install</strong>.
      </>
    ),
  },
  {
    title: 'Sign In with ERP Credentials',
    body: (
      <>
        Open <strong className="font-semibold text-[#000000]">d&apos;furn</strong>, sign in with your ERP username and password, and allow Camera, Notifications, Location, and Media permissions as needed.
      </>
    ),
  },
];

const FEATURE_HIGHLIGHTS = [
  {
    icon: LayoutGrid,
    iconColor: 'text-[#FF7700]',
    title: '13 ERP Modules & Role-Based Access',
    description:
      'Command Center, Leads CRM, Enquiries, Quotations, Job Orders, Clients, Products, Inventory, D2C Orders, Delivery & Install, HRM, Storefront, and Users & Access matched to your RBAC role.',
  },
  {
    icon: FileText,
    iconColor: 'text-[#FF7700]',
    title: 'Instant PDF & Print Export',
    description:
      'Generate, preview, print, and share quotations, job sheets, and ERP documents natively from Android with zero desktop dependency.',
  },
  {
    icon: Camera,
    iconColor: 'text-[#16A34A]',
    title: 'Camera & Delivery Checklists',
    description:
      'Capture site survey and proof-of-delivery photos straight from the camera chooser into job orders and D2C installation checklists.',
  },
  {
    icon: Bell,
    iconColor: 'text-[#16A34A]',
    title: 'Real-Time Push Alerts & Deep-Links',
    description:
      'Receive role-targeted Firebase notifications for leads, approvals, dispatches, and follow-ups that open directly to the right ERP screen.',
  },
];

export default function DownloadAppPage() {
  const [meta, setMeta] = useState<ApkMeta | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState('/api/mobile/download');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareUrl(`${window.location.origin}/download-app`);
    }
    fetch('/api/mobile/download?meta=1')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setMeta(data);
      })
      .catch(() => {});
  }, []);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const resolvedVersion = meta?.version || '4.1.0';

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `Install d'furn Mobile ERP v${resolvedVersion} on your Android phone:\n${shareUrl}\n\nOpen the link in Chrome, tap Download Android APK, allow installation, and sign in with your ERP username & password.`
  )}`;

  return (
    <div
      data-testid="download-app-shell"
      className="min-h-screen bg-[#FAF8F5] px-3.5 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#333333] font-sans antialiased sm:px-6 sm:py-10"
    >
      <div className="mx-auto max-w-[720px] space-y-3.5 sm:space-y-5">
        {/* Top Header Row (compact single row on 360px+ phones) */}
        <div
          data-testid="download-top-bar"
          className="flex items-center justify-between gap-2"
        >
          <span className="text-xs font-bold uppercase tracking-wider text-[#666258]">
            d&apos;furn
          </span>

          <span className="inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5DFD3] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#666258] shadow-xs">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#16A34A]" />
            <span>
              <span className="hidden sm:inline">Direct </span>Android APK · v{resolvedVersion}
            </span>
          </span>
        </div>

        {/* Hero Floating Island */}
        <section className="rounded-2xl border border-[#1F1F1F] bg-[#000000] p-5 text-white shadow-sm sm:rounded-3xl sm:p-8">
          <div className="mb-3.5 flex items-center gap-3 sm:mb-4 sm:gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF7700] text-white shadow-xs sm:h-13 sm:w-13">
              <Smartphone className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.11em] text-[#FF7700] sm:text-[11px]">
                D&apos;furn Modular Systems ERP
              </p>
              <h1 className="text-xl font-bold tracking-tight text-white sm:text-[26px]">
                d&apos;furn
              </h1>
            </div>
          </div>

          <p className="mb-4 text-[13.5px] leading-relaxed text-[#D6D2C9] sm:mb-5 sm:text-sm">
            Full RBAC-enabled D&apos;furn Mobile ERP for Android (<code className="font-mono text-[12px] text-white">com.dfurn.app</code>). Works anywhere on 4G/5G/Wi-Fi with all 13 ERP modules, role-based access, instant PDF &amp; print export, delivery camera checklists, and real-time push alerts.
          </p>

          {/* Compact 3-Column Spec Strip (fits 1 clean row on mobile) */}
          <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[0.06] p-2.5 sm:mb-6 sm:gap-3 sm:p-3">
            <div className="text-center sm:text-left">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Version
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-white sm:text-[13px]">
                v{resolvedVersion}
              </div>
            </div>
            <div className="border-x border-white/10 px-1 text-center sm:px-3 sm:text-left">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Package
              </div>
              <div className="mt-0.5 truncate font-mono text-xs font-bold text-white sm:text-[13px]">
                {meta?.sizeMb ? `${meta.sizeMb} MB` : 'Signed APK'}
              </div>
            </div>
            <div className="text-center sm:text-left">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Platform
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-white sm:text-[13px]">
                Android 8+
              </div>
            </div>
          </div>

          {/* Primary Download CTA (48px+ mobile tap target, single-line) */}
          <a
            href="/api/mobile/download"
            className="flex min-h-[48px] w-full touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-[#FF7700] px-4 py-3 text-[15px] font-bold text-white shadow-xs transition-all active:scale-[0.98] hover:bg-[#E66B00] sm:py-3.5 sm:text-base"
          >
            <Download className="h-5 w-5 shrink-0" />
            <span>Download Android APK</span>
          </a>

          {/* Secondary Actions (2-up side-by-side on mobile, 44px+ touch targets) */}
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:mt-3 sm:gap-3">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex min-h-[44px] touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white transition-all active:scale-[0.98] hover:bg-white/15 sm:gap-2 sm:px-4 sm:text-sm"
            >
              {copied ? (
                <Check className="h-4 w-4 shrink-0 text-[#16A34A]" />
              ) : (
                <Copy className="h-4 w-4 shrink-0" />
              )}
              <span>
                {copied ? (
                  'Copied'
                ) : (
                  <>
                    Copy <span className="hidden sm:inline">Install </span>Link
                  </>
                )}
              </span>
            </button>

            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[44px] touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#16A34A] px-3 py-2.5 text-xs font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#15803D] sm:gap-2 sm:px-4 sm:text-sm"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>
                <span className="hidden sm:inline">Send Link on </span>WhatsApp
              </span>
            </a>
          </div>

          <Link
            href="/app"
            className="mt-2.5 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-transparent px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
          >
            <span>Open Mobile ERP &amp; Crew Web App (/app) →</span>
          </Link>
        </section>

        {/* 3-Step Installation Floating Card */}
        <section className="rounded-2xl border border-[#E5DFD3] bg-white p-4 shadow-xs sm:p-6">
          <div className="mb-3.5 flex items-center gap-3 sm:mb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] text-[#166534]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold text-[#000000] sm:text-base">
                Quick 3-Step Installation
              </h2>
              <p className="text-xs text-[#666258]">
                Verified direct APK release for d&apos;furn Android devices
              </p>
            </div>
          </div>

          <ol className="space-y-2.5 sm:space-y-3">
            {INSTALL_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="flex items-start gap-3 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] p-3 sm:gap-3.5 sm:p-3.5"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#000000] font-mono text-xs font-bold text-white">
                  {index + 1}
                </span>
                <div className="min-w-0 text-[13px] leading-relaxed text-[#333333] sm:text-[13.5px]">
                  <div className="mb-0.5 font-semibold text-[#000000]">
                    {step.title}
                  </div>
                  <div>{step.body}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Feature Summary Floating Card */}
        <section className="rounded-2xl border border-[#E5DFD3] bg-white p-4 shadow-xs sm:p-6">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
            <h2 className="text-[15px] font-bold text-[#000000] sm:text-base">
              What&apos;s Included in v{resolvedVersion}
            </h2>
            <span className="rounded-full border border-[#E5DFD3] bg-[#FAF8F5] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#666258]">
              Full Mobile ERP · RBAC
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3.5">
            {FEATURE_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] p-3.5 sm:p-4"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5DFD3] bg-white">
                    <Icon className={`h-4 w-4 ${item.iconColor}`} />
                  </div>
                  <div className="min-w-0 text-[13px] leading-relaxed text-[#333333]">
                    <div className="mb-0.5 font-bold text-[#000000]">
                      {item.title}
                    </div>
                    <div className="text-[#666258]">{item.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer Note */}
        <p className="pb-1 text-center text-xs text-[#666258]">
          D&apos;furn Modular Systems ERP · Internal Team Distribution ·{' '}
          <Link href="/privacy" className="underline hover:text-[#000000]">
            Privacy Notice &amp; Grievance Officer
          </Link>
        </p>
      </div>
    </div>
  );
}
