/**
 * Shared employee identity, Aadhaar, PAN, and banking PII masking helpers.
 * Ensures raw 12-digit Aadhaar numbers are never persisted or broadcast unmasked.
 */

export function maskAadhaarForStorage(raw: string | null | undefined): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `XXXX XXXX ${digits.slice(-4)}`;
  }
  return trimmed;
}

export function maskEmployeeSensitiveFields<T extends Record<string, any>>(
  employee: T,
  callerRole: string
): T {
  if (callerRole === 'SUPER_ADMIN') {
    return employee;
  }
  return {
    ...employee,
    aadhaarNumber: employee.aadhaarNumber
      ? `•••• •••• ${String(employee.aadhaarNumber).slice(-4)}`
      : null,
    panNumber: employee.panNumber ? `••••••${String(employee.panNumber).slice(-4)}` : null,
    accountNumber: employee.accountNumber
      ? `••••••••${String(employee.accountNumber).slice(-4)}`
      : null,
    bankName: employee.bankName ? '••••' : null,
    ifscCode: null,
    baseRate: null,
  };
}
