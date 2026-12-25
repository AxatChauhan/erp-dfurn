import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DocumentSnapshot } from './order-rules';

const KIND_TITLES: Record<DocumentSnapshot['kind'], string> = {
  receipt: 'PAYMENT RECEIPT VOUCHER',
  invoice: 'TAX INVOICE',
  credit_note: 'CREDIT NOTE',
};

const inr = (paise: number) => `INR ${(Math.round(paise) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

export function generateDocumentPdfBuffer(
  docNumber: string,
  snap: DocumentSnapshot
): Buffer {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.setTextColor(0, 0, 0);
  doc.text(snap.seller.legalName || "D'furn Modular Systems", 40, 46);

  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`GSTIN: ${snap.seller.gstin} · State Code: ${snap.seller.stateCode}`, 40, 62);
  doc.text(snap.seller.address || 'Ahmedabad & Pithampur, India', 40, 76);

  doc.setFontSize(14);
  doc.setTextColor(255, 119, 0);
  doc.text(KIND_TITLES[snap.kind], 555, 46, { align: 'right' });

  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`Doc No: ${docNumber}`, 555, 62, { align: 'right' });
  doc.text(`Order: ${snap.orderId}`, 555, 76, { align: 'right' });
  doc.text(`Date: ${snap.issuedAtIso.slice(0, 10)}`, 555, 90, { align: 'right' });

  doc.setDrawColor(216, 211, 203);
  doc.line(40, 106, 555, 106);

  doc.setFontSize(10);
  doc.text('Billed / Delivered To:', 40, 126);
  doc.setFontSize(9.5);
  doc.setTextColor(51, 51, 51);
  doc.text(`${snap.buyer.name} (${snap.buyer.mobile})`, 40, 141);
  doc.text(snap.buyer.addressLine, 40, 155, { maxWidth: 480 });
  if (snap.buyer.gstin) {
    doc.text(`Buyer GSTIN: ${snap.buyer.gstin} · Place of Supply: ${snap.buyer.stateCode}`, 40, 175);
  }

  autoTable(doc, {
    startY: snap.buyer.gstin ? 192 : 178,
    head: [['Item & Finish', 'HSN', 'Qty', 'Taxable', 'GST (18%)', 'Total (Incl. Tax)']],
    body: snap.lines.map((l) => [
      `${l.title}\n${l.sizeLabel} · ${l.shadeName}`,
      l.hsnCode,
      String(l.qty),
      inr(l.gst.taxablePaise),
      inr(l.gst.totalGstPaise),
      inr(l.linePaise),
    ]),
    styles: { fontSize: 8.5, cellPadding: 6 },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 360;
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(`Taxable Value: ${inr(snap.gst.taxablePaise)}`, 555, finalY + 28, { align: 'right' });
  if (snap.gst.igstPaise > 0) {
    doc.text(`IGST (18%): ${inr(snap.gst.igstPaise)}`, 555, finalY + 44, { align: 'right' });
  } else {
    doc.text(`CGST (9%): ${inr(snap.gst.cgstPaise)}`, 555, finalY + 44, { align: 'right' });
    doc.text(`SGST (9%): ${inr(snap.gst.sgstPaise)}`, 555, finalY + 60, { align: 'right' });
  }
  doc.setFontSize(12);
  doc.text(`Grand Total: ${inr(snap.totalPaise)}`, 555, finalY + 82, { align: 'right' });

  const arrBuf = doc.output('arraybuffer');
  return Buffer.from(arrBuf);
}
