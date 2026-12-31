/**
 * Shared client-side printable sheet builders and dispatch WhatsApp deep-link formatters.
 * All dynamic strings are HTML-escaped before document.write.
 */

import {
  isDfurnNativeApp,
  printHtmlInNativeApp,
  saveBase64InNativeApp,
} from '@/lib/mobile-native-bridge';

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildDispatchWhatsAppUrl(order: {
  id: string;
  mobile?: string | null;
  customerName?: string | null;
  installDate?: string | null;
  installTime?: string | null;
  assignedCrew?: Array<{ name: string; mobile?: string }>;
  installAssignment?: {
    vehicle?: { number?: string } | null;
    partner?: { name?: string } | null;
    deliveryOtpCode?: string | null;
  } | null;
}): string | null {
  const digits = String(order.mobile || '').replace(/\D/g, '');
  if (!digits) return null;
  const waPhone = digits.length === 10 ? `91${digits}` : digits;

  const crewNames = (order.assignedCrew || []).map((c) => c.name).filter(Boolean).join(', ');
  const crewLeadPhone = (order.assignedCrew || []).find((c) => c.mobile)?.mobile;
  const vehicle = order.installAssignment?.vehicle?.number;
  const slotText = [order.installDate || 'TBD', order.installTime].filter(Boolean).join(' · ');

  const lines = [
    `Hello ${order.customerName || 'Customer'},`,
    `Your D'furn order *${order.id}* delivery & installation update:`,
    `Slot: ${slotText}`,
    crewNames ? `Installation Team: ${crewNames}${crewLeadPhone ? ` (${crewLeadPhone})` : ''}` : null,
    vehicle ? `Vehicle: ${vehicle}` : null,
    `Please share your 4-digit handover OTP from your order tracking page on completion.`,
    `Track live: ${typeof window !== 'undefined' ? window.location.origin : ''}/showcase/order/${encodeURIComponent(order.id)}`,
  ].filter(Boolean);

  return `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function openInstallJobSheetPrint(order: any): void {
  if (typeof window === 'undefined' || !order) return;
  const addr = order.addressSnapshotJson || {};
  const crewNames = (order.assignedCrew || []).map((c: any) => c.name).filter(Boolean).join(', ') || order.installAssignment?.partner?.name || 'Unassigned';
  const vehicleNo = order.installAssignment?.vehicle?.number || '–';
  const itemsHtml = (order.lines || [])
    .map(
      (l: any) =>
        `<li>${escapeHtml(l.qty)}x <strong>${escapeHtml(l.title)}</strong> (${escapeHtml(l.sizeLabel)} · ${escapeHtml(l.shadeName)})</li>`
    )
    .join('');

  const checklistItems: Array<{ label: string; done?: boolean }> = Array.isArray(
    order.checklist
  )
    ? order.checklist
    : [
        { label: 'Corner crating inspected without transit damage' },
        { label: 'Furniture positioned and leveled cleanly in room' },
        { label: 'Hardware, brackets, and hinges aligned and locked' },
        { label: 'Surface wiped clean and packaging cleared' },
        { label: 'Customer walkthrough & sign-off completed' },
      ];

  const checklistHtml = checklistItems
    .map(
      (c) =>
        `<li>${c.done ? '[✓]' : '[ ]'} ${escapeHtml(c.label)}</li>`
    )
    .join('');

  const sheetTitle = `Install Sheet ${String(order.id ?? '')}`;
  const html = `<!doctype html><html><head><title>${escapeHtml(sheetTitle)}</title>
  <style>
    body{font-family:Arial,sans-serif;padding:28px;color:#111;line-height:1.45}
    h1{margin:0 0 4px;font-size:20px}
    .meta{color:#555;font-size:13px;margin-bottom:14px}
    .box{border:1px solid #d5d0c5;padding:14px;border-radius:10px;margin-top:14px}
    .tag{display:inline-block;background:#000;color:#fff;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:bold}
    ul,ol{padding-left:20px;margin:8px 0}
    li{margin-bottom:4px;font-size:13px}
    .sig{display:flex;justify-content:space-between;margin-top:34px;font-size:12px}
    @media print{button{display:none}}
  </style></head><body>
  <div style="display:flex;justify-content:space-between;align-items:center">
    <h1>D'furn Delivery &amp; Installation Job Sheet</h1>
    <span class="tag">${escapeHtml(order.id)}</span>
  </div>
  <div class="meta">Slot: <strong>${escapeHtml(order.installDate || 'TBD')} ${escapeHtml(order.installTime || '')}</strong> · Crew: <strong>${escapeHtml(crewNames)}</strong> · Vehicle: <strong>${escapeHtml(vehicleNo)}</strong></div>
  <div class="box">
    <strong>Customer:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.mobile)})<br/>
    <strong>Address:</strong> ${escapeHtml(addr.line1 || '')}, ${escapeHtml(addr.city || '')}, ${escapeHtml(addr.state || '')} ${escapeHtml(addr.pincode || '')}<br/>
    <strong>Site Access:</strong> Floor ${escapeHtml(addr.floor || '–')} · Lift: ${addr.hasLift ? 'Yes' : 'No'} · <strong>Handover OTP Verified:</strong> ${order.installAssignment?.otpVerifiedAt ? 'Yes' : 'Ask customer for 4-digit OTP'}
  </div>
  <div class="box"><strong>Furniture Items:</strong><ul>${itemsHtml || '<li>See attached invoice</li>'}</ul></div>
  <div class="box"><strong>6-Point Room Installation Checklist:</strong><ol>${checklistHtml}</ol>
    <div class="sig">
      <span>Customer Signature: ___________________________</span>
      <span>Crew Lead Signature: ___________________________</span>
    </div>
  </div>
  </body></html>`;

  if (printHtmlInNativeApp(html, sheetTitle)) return;

  const win = window.open('', '_blank', 'width=840,height=920');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export function openJobTravelerPrint(job: any): void {
  if (typeof window === 'undefined' || !job) return;

  const dueStr = job.productionDueDate
    ? new Date(job.productionDueDate).toLocaleDateString('en-IN')
    : 'Not scheduled';

  const sheetTitle = `Factory Traveler ${String(job.jobNumber ?? '')}`;
  const html = `<!doctype html><html><head><title>${escapeHtml(sheetTitle)}</title>
  <style>
    body{font-family:Arial,sans-serif;padding:28px;color:#111;line-height:1.45}
    h1{margin:0 0 4px;font-size:20px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
    .box{border:1px solid #d5d0c5;padding:12px;border-radius:10px;font-size:13px}
    .stage-row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee;font-size:13px}
    .sig{display:flex;justify-content:space-between;margin-top:36px;font-size:12px}
  </style></head><body>
  <h1>D'furn Factory Production Traveler</h1>
  <div style="font-size:13px;color:#555">Job Order: <strong>${escapeHtml(job.jobNumber)}</strong> · Client: <strong>${escapeHtml(job.client?.name || 'Client')}</strong></div>
  <div class="grid">
    <div class="box">
      <strong>Order Type:</strong> ${escapeHtml(job.orderTypeName || 'Manufacturing')}<br/>
      <strong>PO / Quote Ref:</strong> ${escapeHtml(job.poNumber || job.quotationCode || '–')}<br/>
      <strong>Due Date:</strong> ${escapeHtml(dueStr)}
    </div>
    <div class="box">
      <strong>Overall Status:</strong> ${escapeHtml(job.status)}<br/>
      <strong>BOM Status:</strong> ${escapeHtml(job.bomStatus)}<br/>
      <strong>Procurement:</strong> ${escapeHtml(job.procurementStatus)}<br/>
      <strong>Floor Stage:</strong> ${escapeHtml(job.productionStatus)}
    </div>
  </div>
  <div class="box" style="margin-top:14px">
    <strong>Workshop Floor Checkpoints</strong>
    <div class="stage-row"><span>1. Panel Cutting &amp; Sizing Verified</span><span>[ ] Sign: ______</span></div>
    <div class="stage-row"><span>2. Edge Banding &amp; Joinery Checked</span><span>[ ] Sign: ______</span></div>
    <div class="stage-row"><span>3. Upholstery / Cushion &amp; Frame Assembly</span><span>[ ] Sign: ______</span></div>
    <div class="stage-row"><span>4. Hardware Pack &amp; Dimensional QC</span><span>[ ] Sign: ______</span></div>
    <div class="stage-row" style="border-bottom:none"><span>5. Corner Protection &amp; Dispatch Ready</span><span>[ ] Sign: ______</span></div>
  </div>
  <div class="sig">
    <span>Floor Supervisor: _______________________</span>
    <span>QC Inspector: _______________________</span>
  </div>
  </body></html>`;

  if (printHtmlInNativeApp(html, sheetTitle)) return;

  const win = window.open('', '_blank', 'width=840,height=920');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export function downloadCsvRows(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  if (typeof window === 'undefined') return;
  const csvCell = (val: string | number | null | undefined) => {
    const raw = String(val ?? '');
    return `"${raw.replace(/"/g, '""')}"`;
  };
  const csvContent = [
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ].join('\r\n');
  if (isDfurnNativeApp()) {
    try {
      const base64 = utf8ToBase64(csvContent);
      if (saveBase64InNativeApp(base64, filename, 'text/csv')) {
        return;
      }
    } catch {
      // Fall through to browser Blob download
    }
  }
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

