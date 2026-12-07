'use client';

import React, { useEffect, useState } from 'react';
import {
  Smartphone,
  Download,
  CheckCircle2,
  ShieldCheck,
  Copy,
  Check,
  MapPin,
  Mic,
  Users,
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

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `Install D'furn Field CRM on your Android phone:\n${shareUrl}\n\nOpen the link in Chrome, tap Download APK, allow installation, and sign in with your ERP username & password.`
  )}`;

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F8F9FA',
        color: '#000000',
        padding: '32px 16px',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        <div
          style={{
            backgroundColor: '#000000',
            color: '#FFFFFF',
            borderRadius: 20,
            padding: '28px 24px',
            marginBottom: 20,
            boxShadow: '0 10px 30px rgba(0,0,0,0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                backgroundColor: '#FF7700',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Smartphone size={28} color="#FFFFFF" />
            </div>
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#FF7700',
                }}
              >
                D&apos;furn Modular Systems ERP
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>
                D&apos;furn Field CRM
              </h1>
            </div>
          </div>

          <p style={{ fontSize: 14, color: '#D1D5DB', lineHeight: 1.5, margin: '0 0 20px 0' }}>
            Standalone Android Field App for Sales Reps &amp; Managers. Works anywhere on 4G/5G/Wi-Fi syncing leads, calls, recordings, WhatsApp outreach, and site visits directly with the cloud database.
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 22,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <span style={{ backgroundColor: '#1F2937', padding: '6px 12px', borderRadius: 999 }}>
              Version {meta?.version || '2.5.0'}
            </span>
            <span style={{ backgroundColor: '#1F2937', padding: '6px 12px', borderRadius: 999 }}>
              {meta?.sizeMb ? `${meta.sizeMb} MB Signed APK` : 'Signed Release APK'}
            </span>
            <span style={{ backgroundColor: '#1F2937', padding: '6px 12px', borderRadius: 999 }}>
              Android 8.0+
            </span>
          </div>

          <a
            href="/api/mobile/download"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              width: '100%',
              backgroundColor: '#FF7700',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: 16,
              padding: '15px 20px',
              borderRadius: 12,
              textDecoration: 'none',
            }}
          >
            <Download size={20} />
            Download Android App (.apk)
          </a>

          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleCopyLink}
              style={{
                flex: 1,
                minWidth: 160,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: '#1F2937',
                color: '#FFFFFF',
                border: '1px solid #374151',
                borderRadius: 10,
                padding: '10px 14px',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {copied ? <Check size={16} color="#16A34A" /> : <Copy size={16} />}
              {copied ? 'Install Link Copied' : 'Copy Install Link'}
            </button>

            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noreferrer"
              style={{
                flex: 1,
                minWidth: 160,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: '#16A34A',
                color: '#FFFFFF',
                borderRadius: 10,
                padding: '10px 14px',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <Share2 size={16} />
              Send Link on WhatsApp
            </a>
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 18,
            padding: 22,
            marginBottom: 18,
            border: '1px solid #E5E7EB',
          }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 14px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} color="#16A34A" />
            Quick 3-Step Installation on Any Android Phone
          </h2>

          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, color: '#374151', lineHeight: 1.7 }}>
            <li>
              Tap <strong>Download Android App (.apk)</strong> above in Chrome on the target phone. If Chrome shows a file warning, tap <strong>Download anyway</strong>.
            </li>
            <li>
              Open the downloaded <code>dfurn-field-crm.apk</code> file. If prompted, tap <strong>Settings</strong> and toggle <strong>Allow from this source</strong>, then tap <strong>Install</strong>.
            </li>
            <li>
              Open <strong>D&apos;furn Field CRM</strong>, sign in with your ERP username and password, and accept Location, Phone, and Contacts permissions.
            </li>
          </ol>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 18,
            padding: 22,
            border: '1px solid #E5E7EB',
          }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 14px 0' }}>
            What&apos;s Included in v{meta?.version || '2.4.1'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Users size={18} color="#FF7700" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: '#374151' }}>
                <strong>Call &amp; Text Tracking + Stage Lock</strong>
                <div>Shows By Call / By Text / Call &amp; Text contact badges on every lead, auto-advances Dial Queue on WhatsApp outreach, and locks completed stages forward-only.</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Mic size={18} color="#FF7700" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: '#374151' }}>
                <strong>Standalone AI Call Transcripts</strong>
                <div>Auto-captures phone recordings, uploads directly, extracts Gemini AI insights, and displays clear plain-language call outcomes.</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <MapPin size={18} color="#16A34A" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: '#374151' }}>
                <strong>Live GPS &amp; Simplified Controls</strong>
                <div>1-tap Google Maps navigation on every lead card, manual lead creation for managers, Manager Notes, and clear status labels like Not a Fit.</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <CheckCircle2 size={18} color="#16A34A" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: '#374151' }}>
                <strong>Site Visit Product Capture &amp; WhatsApp</strong>
                <div>Full catalogue product specs &amp; site measurements inside visits, plus WhatsApp greeting dispatch logged directly to lead history.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
