'use client';

import React, { useState } from 'react';
import { X, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { TelephonyConfig } from './leadHelpers';

interface HandsetConfigModalProps {
  initialConfig: TelephonyConfig;
  onClose: () => void;
  onSaved: (config: TelephonyConfig) => void;
}

export default function HandsetConfigModal({
  initialConfig,
  onClose,
  onSaved,
}: HandsetConfigModalProps) {
  const [webhookUrl, setWebhookUrl] = useState(initialConfig.telephonyWebhookUrl || '');
  const [deviceName, setDeviceName] = useState(initialConfig.telephonyDeviceName || '');
  const [enabled, setEnabled] = useState(initialConfig.telephonyEnabled);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/telephony/rep-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telephonyWebhookUrl: webhookUrl.trim() || null,
          telephonyDeviceName: deviceName.trim() || null,
          telephonyEnabled: enabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save handset configuration');
        return;
      }
      const nextConfig: TelephonyConfig = {
        telephonyEnabled: data.config?.telephonyEnabled ?? enabled,
        telephonyWebhookUrl: data.config?.telephonyWebhookUrl ?? (webhookUrl.trim() || null),
        telephonyDeviceName: data.config?.telephonyDeviceName ?? (deviceName.trim() || null),
      };
      onSaved(nextConfig);
      toast.success('Handset bridge settings saved.');
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Error saving handset settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'rgba(0,0,0,0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          background: '#FFFFFF',
          borderRadius: 14,
          maxWidth: 480,
          width: '100%',
          border: '1px solid #E5DFD3',
          boxShadow: '0 18px 48px rgba(0,0,0,0.28)',
          padding: 20,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2">
            <Smartphone size={16} className="text-[#FF7700]" />
            <h3 className="text-[15px] font-extrabold text-[#000000]">
              Mobile Handset Bridge Setup
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-[#8B8778] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
              Handset Webhook URL (HTTPS)
            </label>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://dialer-bridge.example.com/hook"
              className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12.5px] text-[#111111]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
              Device Label
            </label>
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="Sales Desk Pixel / Work Phone"
              className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12.5px] text-[#111111]"
            />
          </div>

          <label className="flex items-center gap-2 text-[12.5px] text-[#222222] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>Enable 1-click handset call dispatch</span>
          </label>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#DCD5C4] bg-[#FAF8F5] text-[12px] font-bold text-[#333333] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-4 py-2 rounded-lg bg-[#000000] text-white text-[12px] font-bold cursor-pointer disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
}
