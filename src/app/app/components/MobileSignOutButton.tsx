'use client';

import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import { notifyNativeLogout } from '@/lib/mobile-native-bridge';

export default function MobileSignOutButton() {
  const [busy, setBusy] = useState(false);

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout
    }
    notifyNativeLogout();
    window.location.href = '/login';
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={busy}
      className="w-full h-11 rounded-xl bg-[#FF7700] hover:bg-[#e66b00] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
    >
      <LogOut className="w-4 h-4" />
      <span>{busy ? 'Signing Out...' : 'Sign Out'}</span>
    </button>
  );
}
