import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ExportColumn {
  header: string;
  key: string;
}

export function exportToCSV(
  filename: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): void {
  const headerLine = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((c) => {
        const val = row[c.key] ?? '';
        return `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(','),
  );
  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${filename}.csv`);
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): void {
  const formattedRows = rows.map((row) => {
    const out: Record<string, string | number | boolean> = {};
    for (const col of columns) {
      out[col.header] = row[col.key] ?? '';
    }
    return out;
  });
  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportToPDF(
  filename: string,
  title: string,
  subtitle: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFillColor(11, 17, 22);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');

  doc.setTextColor(16, 185, 129);
  doc.setFontSize(14);
  doc.text('ISLAMICITY 4B KAFFAH AGRO-IOT', 40, 28);

  doc.setTextColor(241, 245, 249);
  doc.setFontSize(11);
  doc.text(title, 40, 46);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(9);
  doc.text(`${subtitle} · ${new Date().toLocaleString()}`, 40, 82);

  autoTable(doc, {
    startY: 96,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => String(row[c.key] ?? ''))),
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(`${filename}.pdf`);
}

export async function exportToGoogleSheets(
  filename: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): Promise<{ copiedToClipboard: boolean }> {
  const tsvHeader = columns.map((c) => c.header).join('\t');
  const tsvRows = rows.map((row) =>
    columns.map((c) => String(row[c.key] ?? '').replace(/\t|\n/g, ' ')).join('\t'),
  );
  const tsv = [tsvHeader, ...tsvRows].join('\n');

  let copiedToClipboard = false;
  try {
    await navigator.clipboard.writeText(tsv);
    copiedToClipboard = true;
  } catch {
    copiedToClipboard = false;
  }

  // Also download a Google Sheets compatible .csv import file
  exportToCSV(`${filename}_google_sheets`, columns, rows);
  return { copiedToClipboard };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
