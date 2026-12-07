import { jsPDF } from 'jspdf';
import type { AuditLog } from '../types/api';

let cachedLogoDataUrl: string | null = null;

async function loadLogo(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const res = await fetch('/images/ppra-logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = url;
    return url;
  } catch {
    return null;
  }
}

export async function downloadAuditLogsPdf(items: AuditLog[], filterSummary: string) {
  const logo = await loadLogo();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const cols = [34, 48, 22, 36, 105, 28]; // Total = 273 mm (297 - 24)
  const headers = ['Timestamp (UTC)', 'User', 'Action', 'Entity', 'Details', 'IP'];

  const drawHeader = () => {
    if (logo) doc.addImage(logo, 'PNG', marginX, 8, 16, 16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(1, 65, 28);
    doc.text('PUBLIC PROCUREMENT REGULATORY AUTHORITY (PPRA) — AUDIT LOGS REPORT', pageWidth / 2, 14, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Generated: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC  |  Records: ${items.length}  |  ${filterSummary}`,
      pageWidth / 2,
      20,
      { align: 'center' }
    );

    let x = marginX;
    const y = 26;
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    cols.forEach((w, i) => {
      doc.rect(x, y, w, 7, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(1, 65, 28);
      doc.text(headers[i], x + 1.5, y + 4.8);
      x += w;
    });
    return y + 7;
  };

  let y = drawHeader();

  items.forEach((log, idx) => {
    const rowHeight = 7.5;
    if (y + rowHeight > pageHeight - 12) {
      doc.addPage();
      y = drawHeader();
    }

    if (idx % 2 === 1) {
      doc.setFillColor(240, 253, 244);
      doc.rect(marginX, y, cols.reduce((a, b) => a + b, 0), rowHeight, 'F');
    }

    const userText = log.userFullName ? `${log.userFullName} (${log.userEmail || ''})` : log.userEmail || 'System';
    const entityText = `${log.entityName} #${log.entityId || ''}`;
    const detailText = (log.newValues || log.oldValues || '—').replace(/\s+/g, ' ');
    const cells = [
      new Date(log.timestampUtc).toISOString().replace('T', ' ').slice(0, 19),
      userText,
      log.action,
      entityText,
      detailText,
      log.ipAddress || '—',
    ];

    let x = marginX;
    doc.setDrawColor(203, 213, 225);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(15, 23, 42);

    cols.forEach((w, i) => {
      doc.rect(x, y, w, rowHeight);
      const maxChars = Math.max(8, Math.floor(w / 1.55));
      const val = cells[i].length > maxChars ? cells[i].slice(0, maxChars - 1) + '…' : cells[i];
      doc.text(val, x + 1.5, y + 4.8);
      x += w;
    });

    y += rowHeight;
  });

  doc.save(`PPRA_Audit_Logs_${new Date().toISOString().slice(0, 10)}.pdf`);
}
