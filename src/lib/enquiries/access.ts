import { NextResponse } from 'next/server';
import type { SessionPayload } from '@/lib/session';

/**
 * Enforces SALES ownership boundaries on enquiry sub-resources.
 */
export function ensureEnquirySessionAccess(
  enquiry: { salespersonId?: string | null; enteredById?: string | null },
  session: SessionPayload
): NextResponse | null {
  if (session.role !== 'SALES') return null;

  const isOwner =
    (session.employeeId && enquiry.salespersonId === session.employeeId) ||
    enquiry.enteredById === session.userId;

  if (!isOwner) {
    return NextResponse.json(
      { error: 'Forbidden: You can only access your own assigned enquiries.' },
      { status: 403 }
    );
  }
  return null;
}
