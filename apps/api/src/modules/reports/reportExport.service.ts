import PDFDocument from 'pdfkit';
import { formatIstDateTime } from '../../utils/dateRange.js';

export interface ReportTableData {
  title: string;
  filterSummary: string;
  summaryStats: Array<{ label: string; value: string | number }>;
  columns: Array<{ header: string; key: string }>;
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}

/**
 * Prevents CSV formula injection (Excel/Sheets) by prefixing leading
 * =, +, -, @, tab, or carriage-return characters with a single quote.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateReportCsv(data: ReportTableData): string {
  const metaLines = [
    `SR CODE LABS — ${data.title}`,
    `Generated (IST): ${formatIstDateTime(new Date())}`,
    `Filters: ${data.filterSummary}`,
    '',
  ].map((line) => sanitizeCsvCell(line));

  const headerLine = data.columns.map((c) => sanitizeCsvCell(c.header)).join(',');
  const rowLines = data.rows.map((row) =>
    data.columns.map((c) => sanitizeCsvCell(row[c.key])).join(','),
  );

  return [...metaLines, headerLine, ...rowLines].join('\r\n');
}

export async function generateReportPdfBuffer(data: ReportTableData): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 36,
      bufferPages: true,
      info: {
        Title: `SR CODE LABS - ${data.title}`,
        Author: 'SR CODE LABS',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - 72;

    // Header
    doc.rect(0, 0, doc.page.width, 10).fill('#7C3AED');
    doc
      .fillColor('#09090B')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('SR CODE LABS  |  BUILD. INNOVATE. SCALE.', 36, 24);

    doc.fillColor('#09090B').font('Helvetica-Bold').fontSize(18).text(data.title, 36, 42);

    doc
      .fillColor('#52525B')
      .font('Helvetica')
      .fontSize(9)
      .text(
        `Generated (IST): ${formatIstDateTime(new Date())}   |   Filters: ${data.filterSummary}`,
        36,
        66,
      );

    // Summary stats bar
    let y = 86;
    if (data.summaryStats.length > 0) {
      const summaryText = data.summaryStats.map((s) => `${s.label}: ${s.value}`).join('   •   ');
      doc.roundedRect(36, y, pageWidth, 24, 4).fillAndStroke('#F4F4F5', '#E4E4E7');
      doc
        .fillColor('#18181B')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(summaryText, 44, y + 7, { width: pageWidth - 16 });
      y += 34;
    }

    // Table
    const colCount = Math.max(1, data.columns.length);
    const colWidth = pageWidth / colCount;

    const drawTableHeader = (topY: number) => {
      doc.rect(36, topY, pageWidth, 22).fill('#09090B');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
      data.columns.forEach((col, idx) => {
        doc.text(col.header, 40 + idx * colWidth, topY + 7, {
          width: colWidth - 8,
          ellipsis: true,
          lineBreak: false,
        });
      });
      return topY + 22;
    };

    y = drawTableHeader(y);

    if (data.rows.length === 0) {
      doc
        .fillColor('#71717A')
        .font('Helvetica')
        .fontSize(9)
        .text('No records match the selected filters.', 36, y + 12);
    } else {
      data.rows.forEach((row, rIdx) => {
        if (y > doc.page.height - 64) {
          doc.addPage();
          y = drawTableHeader(36);
        }
        if (rIdx % 2 === 1) {
          doc.rect(36, y, pageWidth, 20).fill('#FAFAFA');
        }
        doc.fillColor('#18181B').font('Helvetica').fontSize(7.5);
        data.columns.forEach((col, cIdx) => {
          const val = row[col.key] ?? '';
          doc.text(String(val), 40 + cIdx * colWidth, y + 6, {
            width: colWidth - 8,
            ellipsis: true,
            lineBreak: false,
          });
        });
        y += 20;
      });
    }

    // Page numbering on every page
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      doc
        .fillColor('#71717A')
        .font('Helvetica')
        .fontSize(8)
        .text(
          `SR Learn — Confidential Internal Report   |   Page ${i + 1} of ${range.count}`,
          36,
          doc.page.height - 28,
          { align: 'center', width: pageWidth },
        );
    }

    doc.end();
  });
}
