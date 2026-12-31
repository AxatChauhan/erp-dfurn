import crypto from 'node:crypto';

export const INSTALL_STATUSES = [
  'scheduled',
  'in_transit',
  'arrived',
  'installing',
  'installed',
  'issue_reported',
] as const;

export type InstallStatus = (typeof INSTALL_STATUSES)[number];

export const INSTALL_STATUS_LABELS: Record<InstallStatus, string> = {
  scheduled: 'Scheduled',
  in_transit: 'In Transit',
  arrived: 'Arrived at Site',
  installing: 'Installing',
  installed: 'Installed',
  issue_reported: 'Issue Reported',
};

export interface InstallChecklistItem {
  key: string;
  label: string;
  required: boolean;
  done: boolean;
  note?: string;
}

export const DEFAULT_INSTALL_CHECKLIST: InstallChecklistItem[] = [
  {
    key: 'packaging_inspected',
    label: 'Corner crating and furniture components checked without transit damage',
    required: true,
    done: false,
  },
  {
    key: 'placement_leveled',
    label: 'Furniture positioned in room and floor glides leveled',
    required: true,
    done: false,
  },
  {
    key: 'hardware_locked',
    label: 'Modular brackets, hinges, bolts, and soft-close hardware locked and tested',
    required: true,
    done: false,
  },
  {
    key: 'surface_cleaned',
    label: 'Upholstery, wood polish, and powder-coated finish wiped clean',
    required: true,
    done: false,
  },
  {
    key: 'debris_cleared',
    label: 'All crating wood, strapping, and foam packaging cleared from site',
    required: true,
    done: false,
  },
  {
    key: 'customer_walkthrough',
    label: 'Care instructions and 5-year warranty walkthrough completed with customer',
    required: false,
    done: false,
  },
];

export function generateHandoverOtp(): string {
  return String(crypto.randomInt(1000, 10000));
}

export function normalizeInstallChecklist(raw: unknown): InstallChecklistItem[] {
  const incoming = Array.isArray(raw) ? raw : [];
  const byKey = new Map<string, { done?: boolean; note?: string }>();
  for (const item of incoming) {
    if (item && typeof item === 'object' && 'key' in item) {
      const rec = item as { key?: unknown; done?: unknown; note?: unknown };
      if (typeof rec.key === 'string') {
        byKey.set(rec.key, {
          done: Boolean(rec.done),
          note: typeof rec.note === 'string' ? rec.note.replaceAll('\u2014', '·').trim() : undefined,
        });
      }
    }
  }

  return DEFAULT_INSTALL_CHECKLIST.map((base) => {
    const patch = byKey.get(base.key);
    return {
      ...base,
      done: patch ? Boolean(patch.done) : false,
      ...(patch?.note ? { note: patch.note } : {}),
    };
  });
}

export function validateInstallCompletion(input: {
  expectedOtp?: string | null;
  otpInput?: string | null;
  otpVerifiedAt?: Date | string | null;
  checklist: InstallChecklistItem[];
  customerSignName?: string | null;
  adminOverride?: boolean;
}): { ok: true; otpVerifiedNow: boolean } | { ok: false; error: string } {
  const signName = String(input.customerSignName || '').trim();
  if (!signName && !input.adminOverride) {
    return { ok: false, error: 'Customer sign-off name is required to complete installation.' };
  }

  const missingRequired = input.checklist.filter((c) => c.required && !c.done);
  if (missingRequired.length > 0 && !input.adminOverride) {
    return {
      ok: false,
      error: `Complete all required checks before handover (${missingRequired.length} remaining).`,
    };
  }

  let otpVerifiedNow = Boolean(input.otpVerifiedAt);
  if (!otpVerifiedNow && input.expectedOtp && !input.adminOverride) {
    const cleanInput = String(input.otpInput || '').replace(/\D/g, '');
    if (cleanInput !== input.expectedOtp) {
      return {
        ok: false,
        error: 'Enter the 4-digit delivery OTP shown on the customer order screen.',
      };
    }
    otpVerifiedNow = true;
  }

  return { ok: true, otpVerifiedNow };
}

export function validateInstallStatusTransition(
  currentStatus: string,
  nextStatus: string
): { ok: true } | { ok: false; error: string } {
  if (!INSTALL_STATUSES.includes(nextStatus as InstallStatus)) {
    return { ok: false, error: `Invalid installation status: ${nextStatus}` };
  }
  if (currentStatus === 'installed' && nextStatus !== 'issue_reported') {
    return { ok: false, error: 'Completed installation can only log a post-install snag.' };
  }
  return { ok: true };
}

export function validateRescheduleSlot(
  installDate: string,
  installTime: string
): { ok: true; installDate: string; installTime: string } | { ok: false; error: string } {
  const cleanDate = String(installDate || '').trim();
  const cleanTime = String(installTime || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return { ok: false, error: 'Install date must be in YYYY-MM-DD format.' };
  }
  if (!cleanTime) {
    return { ok: false, error: 'Install time slot is required.' };
  }
  return { ok: true, installDate: cleanDate, installTime: cleanTime };
}
