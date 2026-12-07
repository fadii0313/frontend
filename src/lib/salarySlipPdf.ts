import { jsPDF } from 'jspdf';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export interface SalarySlipPdfData {
  employeeCode: string;
  employeeName: string;
  designationName: string;
  employmentStatus: string;
  cnic: string;
  dateOfBirth: string;
  joiningDate: string;
  officeName: string;
  payYear: number;
  payMonth: number;
  basicSalary: number;
  allowances: number;
  bonus: number;
  deductions: number;
  netSalary: number;
  bankAccountNumber: string;
  slipNumber?: string | null;
}

function fmtAmount(n: number): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

let cachedLogoDataUrl: string | null = null;

async function loadPpraLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const res = await fetch('/images/ppra-logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return null;
  }
}

interface TableRowItem {
  sr: string;
  type: string;
  amount: string;
  bold?: boolean;
  headerBg?: [number, number, number];
  totalBg?: [number, number, number];
}

function drawTable(
  doc: jsPDF,
  startX: number,
  startY: number,
  colWidths: [number, number, number],
  rows: TableRowItem[]
): number {
  const rowHeight = 8;
  let y = startY;
  const totalWidth = colWidths[0] + colWidths[1] + colWidths[2];

  rows.forEach((r, idx) => {
    if (r.headerBg) {
      doc.setFillColor(...r.headerBg);
      doc.rect(startX, y, totalWidth, rowHeight, 'F');
    } else if (r.totalBg) {
      doc.setFillColor(...r.totalBg);
      doc.rect(startX, y, totalWidth, rowHeight, 'F');
    } else if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(startX, y, totalWidth, rowHeight, 'F');
    }

    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.rect(startX, y, colWidths[0], rowHeight);
    doc.rect(startX + colWidths[0], y, colWidths[1], rowHeight);
    doc.rect(startX + colWidths[0] + colWidths[1], y, colWidths[2], rowHeight);

    doc.setFont('helvetica', r.bold ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    if (r.headerBg) {
      doc.setTextColor(1, 65, 28);
    } else {
      doc.setTextColor(15, 23, 42);
    }

    doc.text(r.sr, startX + 3, y + 5.4);
    doc.text(r.type, startX + colWidths[0] + 3, y + 5.4);
    doc.text(r.amount, startX + totalWidth - 3, y + 5.4, { align: 'right' });

    y += rowHeight;
  });

  return y;
}

function renderSlipPage(doc: jsPDF, data: SalarySlipPdfData, logoDataUrl: string | null) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;

  // Subtle Page Frame + Top Emerald Accent Bar
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setFillColor(0, 104, 55);
  doc.rect(10, 10, pageWidth - 20, 3.5, 'F');

  let y = 22;

  // HD PPRA Logo on Official Header
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', marginX, 16, 23, 23);
  }

  // Official Centered Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('GOVERNMENT OF PAKISTAN', pageWidth / 2, y, { align: 'center' });
  y += 5.2;
  doc.setFontSize(11.5);
  doc.text('PUBLIC PROCUREMENT REGULATORY AUTHORITY', pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('(E-Pak Acquisition & Disposal System - EPADS)', pageWidth / 2, y, { align: 'center' });
  y += 4.8;
  doc.text('ISLAMABAD', pageWidth / 2, y, { align: 'center' });
  y += 5;

  // Emerald Divider Line
  doc.setDrawColor(0, 104, 55);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6.5;

  // Statement Title Banner
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y - 4.5, contentWidth, 8.5, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(1, 65, 28);
  doc.text(`Salary Statement (${MONTHS[data.payMonth - 1]} ${data.payYear})`, pageWidth / 2, y + 1.2, { align: 'center' });
  y += 10;

  // Framed Employee Metadata Card
  const metaHeight = 29;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, metaHeight, 1.5, 1.5, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.2);

  const leftX = marginX + 4;
  const rightColX = pageWidth - marginX - 4;
  let my = y + 6.2;

  const writeMetaLine = (leftLabel: string, leftVal: string, rightLabel?: string, rightVal?: string) => {
    doc.setFont('helvetica', 'bold');
    doc.text(leftLabel, leftX, my);
    const lw = doc.getTextWidth(leftLabel + ' ');
    doc.setFont('helvetica', 'normal');
    doc.text(leftVal || '-', leftX + lw, my);

    if (rightLabel) {
      const rVal = rightVal || '-';
      const rw = doc.getTextWidth(rVal);
      doc.setFont('helvetica', 'normal');
      doc.text(rVal, rightColX, my, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(rightLabel + ' ', rightColX - rw - 1, my, { align: 'right' });
    }
    my += 6.2;
  };

  writeMetaLine('Name:', data.employeeName, data.slipNumber ? 'Slip #:' : 'Emp. Code:', data.slipNumber || data.employeeCode);
  writeMetaLine('Designation:', data.designationName || '-', 'Office:', data.officeName || '-');
  writeMetaLine('Grade/Status:', data.employmentStatus || 'Active', 'CNIC:', data.cnic || '-');
  writeMetaLine('D.O.B:', data.dateOfBirth || '-', 'D.O. Joining:', data.joiningDate || '-');

  y += metaHeight + 8;

  // Pay and Allowances
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(1, 65, 28);
  doc.text('Pay and Allowances', marginX, y);
  y += 3.5;

  const gross = data.basicSalary + data.allowances + data.bonus;
  const colWidths: [number, number, number] = [22, contentWidth - 72, 50];

  y = drawTable(doc, marginX, y, colWidths, [
    { sr: 'Sr.#', type: 'Wage Type', amount: 'Amount (PKR)', bold: true, headerBg: [236, 253, 245] },
    { sr: '1.', type: 'Lump Sum / Basic Salary', amount: fmtAmount(data.basicSalary) },
    { sr: '2.', type: 'Allowances', amount: data.allowances > 0 ? fmtAmount(data.allowances) : '0.00' },
    { sr: '3.', type: 'Bonus / Others', amount: data.bonus > 0 ? fmtAmount(data.bonus) : '0.00' },
    { sr: '', type: 'Total Gross Salary', amount: fmtAmount(gross), bold: true, totalBg: [241, 245, 249] },
  ]);

  y += 8;

  // Deductions-General
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(153, 27, 27);
  doc.text('Deductions - General', marginX, y);
  y += 3.5;

  y = drawTable(doc, marginX, y, colWidths, [
    { sr: 'Sr.#', type: 'Deduction Type', amount: 'Amount (PKR)', bold: true, headerBg: [254, 242, 242] },
    { sr: '1.', type: 'Income Tax / Deductions', amount: fmtAmount(data.deductions) },
    { sr: '2.', type: 'Others', amount: '0.00' },
    { sr: '', type: 'Total Deductions', amount: fmtAmount(data.deductions), bold: true, totalBg: [241, 245, 249] },
  ]);

  y += 10;

  // Highlighted Net Salary Box
  doc.setFillColor(220, 252, 231);
  doc.setDrawColor(22, 163, 74);
  doc.setLineWidth(0.5);
  doc.roundedRect(marginX, y, contentWidth, 12, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(1, 65, 28);
  doc.text('Net Salary Payable (PKR):', marginX + 4, y + 7.6);
  doc.text(
    `PKR ${fmtAmount(data.netSalary)}/-`,
    pageWidth - marginX - 4,
    y + 7.6,
    { align: 'right' }
  );

  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(51, 65, 85);
  doc.text('Bank Account Number:', marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(data.bankAccountNumber || '-', marginX + doc.getTextWidth('Bank Account Number: '), y);

  // Footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Note: This is a computer-generated salary statement and does not require a physical signature.',
    pageWidth / 2,
    pageHeight - 16,
    { align: 'center' }
  );
}

export async function downloadSingleSalaryPdf(data: SalarySlipPdfData) {
  const logoDataUrl = await loadPpraLogoDataUrl();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderSlipPage(doc, data, logoDataUrl);
  doc.save(`Salary-Statement-${data.payYear}-${String(data.payMonth).padStart(2, '0')}-${data.employeeCode}.pdf`);
}

export async function downloadBulkSalaryPdf(items: SalarySlipPdfData[], year: number, month: number) {
  if (items.length === 0) return;
  const logoDataUrl = await loadPpraLogoDataUrl();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  items.forEach((item, idx) => {
    if (idx > 0) doc.addPage();
    renderSlipPage(doc, item, logoDataUrl);
  });
  doc.save(`PPRA-Salary-Statements-${year}-${String(month).padStart(2, '0')}.pdf`);
}
