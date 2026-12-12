import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  CoopLedgerEntry,
  DailyRevenuePoint,
  HistoricalCycleRecord,
  KumbungNode,
  Language,
  MonthlySalesPoint,
} from '../types/platform';

export interface ExportColumn {
  header: string;
  key: string;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '""';
  if (typeof value === 'number' || typeof value === 'boolean') {
    return `"${String(value)}"`;
  }
  const str = String(value);
  const safe =
    str !== '-' && /^[=+\-@\t\r]/.test(str) && !/^-\d+(\.\d+)?$/.test(str)
      ? `'${str}`
      : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportToCSV(
  filename: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): void {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key] ?? '')).join(','),
  );
  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${filename}.csv`);
}

export type HarvestFinanceCsvScope = 'combined' | 'harvest' | 'finance';

export interface HarvestFinanceCsvParams {
  lang: Language;
  scope: HarvestFinanceCsvScope;
  adminEmail: string;
  kumbungs: KumbungNode[];
  harvestHistory: HistoricalCycleRecord[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  ledger: CoopLedgerEntry[];
  filename?: string;
}

export interface HarvestFinanceCsvResult {
  filename: string;
  rowCount: number;
  generatedAt: string;
}

function toCsvRow(cells: Array<string | number | boolean | null | undefined>): string {
  return cells.map((cell) => escapeCsvCell(cell)).join(',');
}

export function exportHarvestAndFinanceCSV({
  lang,
  scope,
  adminEmail,
  kumbungs,
  harvestHistory,
  dailyRevenue,
  monthlySales,
  ledger,
  filename,
}: HarvestFinanceCsvParams): HarvestFinanceCsvResult {
  const isId = lang === 'id';
  const isAr = lang === 'ar';
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const defaultPrefix =
    scope === 'harvest'
      ? 'kaffah_laporan_panen'
      : scope === 'finance'
        ? 'kaffah_laporan_keuangan_koperasi'
        : 'kaffah_laporan_panen_dan_keuangan';
  const resolvedName = filename || `${defaultPrefix}_${dateStamp}`;

  const kumbungById: Record<string, KumbungNode> = {};
  for (const node of kumbungs) {
    kumbungById[node.id] = node;
  }

  const lines: string[] = [];
  let rowCount = 0;

  if (scope === 'harvest') {
    lines.push(
      toCsvRow([
        isId ? 'Tipe Data' : isAr ? 'نوع البيانات' : 'Record Type',
        isId ? 'ID Kumbung' : isAr ? 'معرّف الغرفة' : 'Chamber ID',
        isId ? 'Nama Kumbung' : isAr ? 'اسم الغرفة' : 'Chamber Name',
        isId ? 'Lokasi' : isAr ? 'الموقع' : 'Location',
        isId ? 'Spesies Jamur' : isAr ? 'نوع الفطر' : 'Species',
        isId ? 'Siklus / Periode' : isAr ? 'الدورة / الفترة' : 'Cycle / Period',
        isId ? 'Tanggal Tanam' : isAr ? 'تاريخ الزراعة' : 'Planted Date',
        isId ? 'Tanggal Panen' : isAr ? 'تاريخ الحصاد' : 'Harvest Date',
        isId ? 'Volume / Estimasi Panen (kg)' : isAr ? 'حجم / تقدير الحصاد (كجم)' : 'Harvest / Est. Yield (kg)',
        isId ? 'Efisiensi Biologis (%)' : isAr ? 'الكفاءة البيولوجية (%)' : 'Biological Efficiency (%)',
        isId ? 'Kesiapan Panen (%)' : isAr ? 'جاهزية الحصاد (%)' : 'Readiness (%)',
        isId ? 'Durasi Siklus (Hari)' : isAr ? 'مدة الدورة (يوم)' : 'Cycle Days',
        isId ? 'Hemat Air (L)' : isAr ? 'توفير المياه (لتر)' : 'Water Saved (L)',
        isId ? 'Energi (kWh/kg)' : isAr ? 'الطاقة (kWh/kg)' : 'Energy (kWh/kg)',
      ]),
    );

    for (const node of kumbungs) {
      lines.push(
        toCsvRow([
          isId ? 'Kumbung Aktif' : isAr ? 'غرفة نشطة' : 'Active Chamber',
          node.id,
          node.name,
          node.location,
          node.species,
          isId ? 'Siklus Berjalan' : isAr ? 'الدورة الحالية' : 'Current Cycle',
          '-',
          dateStamp,
          Number(node.estimatedYieldKg.toFixed(1)),
          '-',
          node.harvestReadinessPct,
          '-',
          node.waterSavedLiters,
          node.energyKwhPerKg,
        ]),
      );
      rowCount += 1;
    }

    for (const cycle of harvestHistory) {
      const node = kumbungById[cycle.kumbungId];
      lines.push(
        toCsvRow([
          isId ? 'Riwayat Siklus' : isAr ? 'سجل تاريخي' : 'Historical Cycle',
          cycle.kumbungId,
          node?.name ?? cycle.kumbungId,
          node?.location ?? '-',
          node?.species ?? '-',
          cycle.cycleLabel,
          cycle.plantedDate,
          cycle.harvestDate,
          Number(cycle.yieldKg.toFixed(1)),
          Number(cycle.biologicalEfficiencyPct.toFixed(1)),
          100,
          cycle.cycleDays,
          '-',
          '-',
        ]),
      );
      rowCount += 1;
    }

    for (const day of dailyRevenue) {
      lines.push(
        toCsvRow([
          isId ? 'Panen Harian' : isAr ? 'حصاد يومي' : 'Daily Harvest',
          'ALL',
          isId ? 'Agregat Seluruh Kumbung' : isAr ? 'إجمالي جميع الغرف' : 'All Chambers Aggregate',
          'Jawa Barat',
          '-',
          day.date,
          '-',
          day.date,
          Number(day.harvestKg.toFixed(1)),
          '-',
          '-',
          1,
          '-',
          '-',
        ]),
      );
      rowCount += 1;
    }
  } else if (scope === 'finance') {
    lines.push(
      toCsvRow([
        isId ? 'Kategori' : isAr ? 'الفئة' : 'Category',
        isId ? 'Periode / Tanggal' : isAr ? 'الفترة / التاريخ' : 'Period / Date',
        isId ? 'Referensi' : isAr ? 'المرجع' : 'Reference',
        isId ? 'Anggota / Keterangan' : isAr ? 'العضو / البيان' : 'Member / Description',
        isId ? 'Jenis Transaksi' : isAr ? 'نوع المعاملة' : 'Transaction Type',
        isId ? 'Status' : isAr ? 'الحالة' : 'Status',
        isId ? 'Pendapatan / Nominal (IDR)' : isAr ? 'الإيراد / المبلغ (IDR)' : 'Revenue / Amount (IDR)',
        isId ? 'Bagi Hasil Petani 80% (IDR)' : isAr ? 'حصة المزارعين 80% (IDR)' : 'Farmer Share 80% (IDR)',
        isId ? 'Margin Koperasi 20% (IDR)' : isAr ? 'هامش التعاونية 20% (IDR)' : 'Coop Margin 20% (IDR)',
        isId ? 'Margin (%)' : isAr ? 'الهامش (%)' : 'Margin (%)',
        isId ? 'Jumlah Order' : isAr ? 'عدد الطلبات' : 'Orders',
      ]),
    );

    for (const m of monthlySales) {
      lines.push(
        toCsvRow([
          isId ? 'Penjualan Bulanan' : isAr ? 'مبيعات شهرية' : 'Monthly Sales',
          m.month,
          `MTH-${m.month}`,
          isId ? `Rekap Penjualan ${m.month}` : `Sales Recap ${m.month}`,
          'monthly_summary',
          isId ? 'Tercatat' : isAr ? 'مسجل' : 'Recorded',
          Math.round(m.revenueIdr),
          Math.round(m.coopShareIdr),
          Math.round(Math.max(0, m.revenueIdr - m.coopShareIdr)),
          Number(m.marginPct.toFixed(1)),
          '-',
        ]),
      );
      rowCount += 1;
    }

    for (const d of dailyRevenue) {
      lines.push(
        toCsvRow([
          isId ? 'Pendapatan Harian' : isAr ? 'إيرادات يومية' : 'Daily Revenue',
          d.date,
          `DAY-${d.date}`,
          isId ? `Penjualan Harian (${d.ordersCount} order)` : `Daily Sales (${d.ordersCount} orders)`,
          'daily_summary',
          isId ? 'Tercatat' : isAr ? 'مسجل' : 'Recorded',
          Math.round(d.revenueIdr),
          Math.round(d.revenueIdr * 0.8),
          Math.round(d.revenueIdr * 0.2),
          20,
          d.ordersCount,
        ]),
      );
      rowCount += 1;
    }

    for (const entry of ledger) {
      lines.push(
        toCsvRow([
          isId ? 'Buku Besar Koperasi' : isAr ? 'دفتر الأستاذ التعاوني' : 'Cooperative Ledger',
          entry.createdAt ? entry.createdAt.slice(0, 10) : '-',
          entry.bankRef,
          entry.memberName,
          entry.type,
          entry.status === 'settled'
            ? isId
              ? 'Lunas (API)'
              : isAr
                ? 'مكتمل'
                : 'Settled'
            : isId
              ? 'Menunggu'
              : isAr
                ? 'قيد الانتظار'
                : 'Pending',
          Math.round(entry.amountIdr),
          entry.type === 'harvest_payout' ? Math.round(entry.amountIdr) : 0,
          entry.type === 'coop_fee' ? Math.round(entry.amountIdr) : 0,
          '-',
          '-',
        ]),
      );
      rowCount += 1;
    }
  } else {
    const totalMonthlyGross = monthlySales.reduce((sum, m) => sum + m.revenueIdr, 0);
    const totalFarmerShare = monthlySales.reduce((sum, m) => sum + m.coopShareIdr, 0);
    const totalCoopMargin = Math.max(0, totalMonthlyGross - totalFarmerShare);
    const sevenDayRevenue = dailyRevenue.reduce((sum, d) => sum + d.revenueIdr, 0);
    const sevenDayOrders = dailyRevenue.reduce((sum, d) => sum + d.ordersCount, 0);
    const sevenDayHarvest = dailyRevenue.reduce((sum, d) => sum + d.harvestKg, 0);
    const projectedActiveHarvest = kumbungs.reduce((sum, k) => sum + k.estimatedYieldKg, 0);
    const totalHistoricalHarvest = harvestHistory.reduce((sum, h) => sum + h.yieldKg, 0);
    const totalSettledLedger = ledger
      .filter((l) => l.status === 'settled')
      .reduce((sum, l) => sum + l.amountIdr, 0);

    // Header Metadata
    lines.push(
      toCsvRow([
        'ISLAMICITY 4B KAFFAH AGRO-IOT COOPERATIVE',
        isId
          ? 'Laporan Gabungan Panen & Keuangan Koperasi (CSV)'
          : isAr
            ? 'تقرير الحصاد والمالية التعاوني الموحد (CSV)'
            : 'Combined Harvest & Cooperative Finance Report (CSV)',
      ]),
    );
    lines.push(
      toCsvRow([
        'Admin',
        adminEmail,
        isId ? 'Tanggal Ekspor' : isAr ? 'تاريخ التصدير' : 'Exported At',
        now.toISOString(),
      ]),
    );
    lines.push('');

    // KPI Summary
    lines.push(
      toCsvRow([
        isId ? 'RINGKASAN EKSEKUTIF' : isAr ? 'الملخص التنفيذي' : 'EXECUTIVE SUMMARY',
        isId ? 'Nilai' : isAr ? 'القيمة' : 'Value',
        isId ? 'Satuan' : isAr ? 'الوحدة' : 'Unit',
      ]),
    );
    const kpiRows: Array<[string, number, string]> = [
      [isId ? 'Akumulasi Penjualan Bulanan' : 'Cumulative Monthly Sales', Math.round(totalMonthlyGross), 'IDR'],
      [isId ? 'Bagi Hasil Petani (80%)' : 'Farmer Profit Share (80%)', Math.round(totalFarmerShare), 'IDR'],
      [isId ? 'Margin Koperasi (20%)' : 'Cooperative Margin (20%)', Math.round(totalCoopMargin), 'IDR'],
      [isId ? 'Pendapatan 7 Hari Terakhir' : 'Last 7-Day Revenue', Math.round(sevenDayRevenue), 'IDR'],
      [isId ? 'Total Pesanan 7 Hari Terakhir' : 'Last 7-Day Orders', sevenDayOrders, 'order'],
      [isId ? 'Total Panen 7 Hari Terakhir' : 'Last 7-Day Harvest Volume', Number(sevenDayHarvest.toFixed(1)), 'kg'],
      [isId ? 'Estimasi Panen Kumbung Aktif' : 'Active Chambers Projected Yield', Number(projectedActiveHarvest.toFixed(1)), 'kg'],
      [isId ? 'Total Panen Siklus Historis' : 'Historical Cycles Total Yield', Number(totalHistoricalHarvest.toFixed(1)), 'kg'],
      [isId ? 'Pencairan Lunas API Bank' : 'Settled Bank API Payouts', Math.round(totalSettledLedger), 'IDR'],
    ];
    for (const r of kpiRows) {
      lines.push(toCsvRow(r));
    }
    lines.push('');

    // Section 1: Daily Revenue & Harvest Volume
    lines.push(
      toCsvRow([
        isId
          ? '1. PENDAPATAN HARIAN & VOLUME PANEN (7 HARI TERAKHIR)'
          : '1. DAILY REVENUE & HARVEST VOLUME (LAST 7 DAYS)',
      ]),
    );
    lines.push(
      toCsvRow([
        isId ? 'Tanggal' : 'Date',
        isId ? 'Pendapatan Harian (IDR)' : 'Daily Revenue (IDR)',
        isId ? 'Jumlah Order' : 'Orders',
        isId ? 'Rata-Rata / Order (IDR)' : 'Avg / Order (IDR)',
        isId ? 'Volume Panen (kg)' : 'Harvest Volume (kg)',
      ]),
    );
    for (const d of dailyRevenue) {
      const avgOrder = d.ordersCount > 0 ? d.revenueIdr / d.ordersCount : 0;
      lines.push(
        toCsvRow([
          d.date,
          Math.round(d.revenueIdr),
          d.ordersCount,
          Math.round(avgOrder),
          Number(d.harvestKg.toFixed(1)),
        ]),
      );
      rowCount += 1;
    }
    lines.push('');

    // Section 2: Monthly Sales Performance
    lines.push(
      toCsvRow([
        isId
          ? '2. PERFORMA PENJUALAN BULANAN & BAGI HASIL'
          : '2. MONTHLY SALES PERFORMANCE & PROFIT SHARE',
      ]),
    );
    lines.push(
      toCsvRow([
        isId ? 'Bulan' : 'Month',
        isId ? 'Penjualan Kotor (IDR)' : 'Gross Sales (IDR)',
        isId ? 'Bagi Hasil Petani 80% (IDR)' : 'Farmer Share 80% (IDR)',
        isId ? 'Margin Koperasi 20% (IDR)' : 'Coop Margin 20% (IDR)',
        isId ? 'Margin (%)' : 'Margin (%)',
      ]),
    );
    for (const m of monthlySales) {
      lines.push(
        toCsvRow([
          m.month,
          Math.round(m.revenueIdr),
          Math.round(m.coopShareIdr),
          Math.round(Math.max(0, m.revenueIdr - m.coopShareIdr)),
          Number(m.marginPct.toFixed(1)),
        ]),
      );
      rowCount += 1;
    }
    lines.push('');

    // Section 3: Active Chambers Harvest Status
    lines.push(
      toCsvRow([
        isId
          ? '3. STATUS & ESTIMASI PANEN KUMBUNG AKTIF'
          : '3. ACTIVE CHAMBERS HARVEST PROJECTION',
      ]),
    );
    lines.push(
      toCsvRow([
        'ID',
        isId ? 'Nama Kumbung' : 'Chamber Name',
        isId ? 'Lokasi' : 'Location',
        isId ? 'Spesies Jamur' : 'Species',
        isId ? 'Kesiapan Panen (%)' : 'Readiness (%)',
        isId ? 'Estimasi Panen (kg)' : 'Est. Yield (kg)',
        isId ? 'Hemat Air (L)' : 'Water Saved (L)',
        isId ? 'Energi (kWh/kg)' : 'Energy (kWh/kg)',
      ]),
    );
    for (const k of kumbungs) {
      lines.push(
        toCsvRow([
          k.id,
          k.name,
          k.location,
          k.species,
          k.harvestReadinessPct,
          Number(k.estimatedYieldKg.toFixed(1)),
          k.waterSavedLiters,
          k.energyKwhPerKg,
        ]),
      );
      rowCount += 1;
    }
    lines.push('');

    // Section 4: Historical Harvest Cycles
    lines.push(
      toCsvRow([
        isId ? '4. RIWAYAT SIKLUS PANEN HISTORIS' : '4. HISTORICAL HARVEST CYCLES',
      ]),
    );
    lines.push(
      toCsvRow([
        isId ? 'ID Kumbung' : 'Chamber ID',
        isId ? 'Nama Kumbung' : 'Chamber Name',
        isId ? 'Siklus' : 'Cycle',
        isId ? 'Tanggal Tanam' : 'Planted Date',
        isId ? 'Tanggal Panen' : 'Harvest Date',
        isId ? 'Hasil Panen (kg)' : 'Yield (kg)',
        isId ? 'Efisiensi Biologis (%)' : 'Biological Efficiency (%)',
        isId ? 'Durasi (Hari)' : 'Cycle Days',
      ]),
    );
    for (const h of harvestHistory) {
      lines.push(
        toCsvRow([
          h.kumbungId,
          kumbungById[h.kumbungId]?.name ?? h.kumbungId,
          h.cycleLabel,
          h.plantedDate,
          h.harvestDate,
          Number(h.yieldKg.toFixed(1)),
          Number(h.biologicalEfficiencyPct.toFixed(1)),
          h.cycleDays,
        ]),
      );
      rowCount += 1;
    }
    lines.push('');

    // Section 5: Cooperative Ledger
    lines.push(
      toCsvRow([
        isId
          ? '5. BUKU BESAR KOPERASI & TRANSAKSI DIGITAL'
          : '5. COOPERATIVE LEDGER & DIGITAL TRANSACTIONS',
      ]),
    );
    lines.push(
      toCsvRow([
        isId ? 'Referensi Bank' : 'Bank Ref',
        isId ? 'Anggota / Sumber' : 'Member / Source',
        isId ? 'Jenis Transaksi' : 'Type',
        isId ? 'Status' : 'Status',
        isId ? 'Nominal (IDR)' : 'Amount (IDR)',
        isId ? 'Waktu' : 'Timestamp',
      ]),
    );
    for (const l of ledger) {
      lines.push(
        toCsvRow([
          l.bankRef,
          l.memberName,
          l.type,
          l.status === 'settled' ? (isId ? 'Lunas (API)' : 'Settled') : isId ? 'Menunggu' : 'Pending',
          Math.round(l.amountIdr),
          l.createdAt,
        ]),
      );
      rowCount += 1;
    }
  }

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${resolvedName}.csv`);

  return {
    filename: `${resolvedName}.csv`,
    rowCount,
    generatedAt: now.toISOString(),
  };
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

export interface SalesPerformancePdfParams {
  lang: Language;
  adminEmail: string;
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  ledger: CoopLedgerEntry[];
  filename?: string;
}

export interface SalesPerformancePdfResult {
  filename: string;
  pageCount: number;
  generatedAt: string;
}

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY?: number };
};

function formatIdrCompact(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function exportSalesPerformancePDF({
  lang,
  adminEmail,
  dailyRevenue,
  monthlySales,
  ledger,
  filename,
}: SalesPerformancePdfParams): SalesPerformancePdfResult {
  // Standard PDF Type1 Helvetica supports Latin characters cleanly; use English labels for 'ar' so glyphs never break.
  const isId = lang === 'id';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' }) as JsPdfWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const resolvedName = filename || `kaffah_ringkasan_performa_penjualan_${dateStamp}`;

  // Header Banner
  doc.setFillColor(11, 17, 22);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 82, pageWidth, 3, 'F');

  doc.setTextColor(16, 185, 129);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('ISLAMICITY 4B KAFFAH AGRO-IOT COOPERATIVE', marginX, 26);

  doc.setTextColor(248, 250, 252);
  doc.setFontSize(15);
  doc.text(
    isId
      ? 'Laporan Ringkasan Performa Penjualan & Keuangan Koperasi'
      : 'Cooperative Sales Performance & Financial Summary Report',
    marginX,
    47,
  );

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.text(
    `${isId ? 'Admin' : 'Admin'}: ${adminEmail}   |   ${isId ? 'Diunduh Lokal' : 'Generated Locally'}: ${now.toLocaleString(isId ? 'id-ID' : 'en-US')}`,
    marginX,
    66,
  );

  // Aggregate KPI Metrics
  const totalMonthlyGross = monthlySales.reduce((sum, m) => sum + m.revenueIdr, 0);
  const totalFarmerShare = monthlySales.reduce((sum, m) => sum + m.coopShareIdr, 0);
  const totalCoopMargin = Math.max(0, totalMonthlyGross - totalFarmerShare);
  const latestMonth = monthlySales[monthlySales.length - 1];
  const prevMonth = monthlySales.length > 1 ? monthlySales[monthlySales.length - 2] : undefined;
  const momGrowthPct =
    latestMonth && prevMonth && prevMonth.revenueIdr > 0
      ? ((latestMonth.revenueIdr - prevMonth.revenueIdr) / prevMonth.revenueIdr) * 100
      : 0;

  const sevenDayRevenue = dailyRevenue.reduce((sum, d) => sum + d.revenueIdr, 0);
  const sevenDayOrders = dailyRevenue.reduce((sum, d) => sum + d.ordersCount, 0);
  const sevenDayHarvest = dailyRevenue.reduce((sum, d) => sum + d.harvestKg, 0);
  const totalSettledLedger = ledger
    .filter((l) => l.status === 'settled')
    .reduce((sum, l) => sum + l.amountIdr, 0);

  // KPI Summary Cards Row (4 columns)
  const kpiY = 100;
  const cardGap = 10;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const cardHeight = 58;

  const kpiCards = [
    {
      label: isId ? 'TOTAL PENJUALAN BULANAN' : 'CUMULATIVE MONTHLY SALES',
      value: formatIdrCompact(totalMonthlyGross),
      sub: latestMonth
        ? `${latestMonth.month}: ${momGrowthPct >= 0 ? '+' : ''}${momGrowthPct.toFixed(1)}% MoM`
        : '-',
      accent: [16, 185, 129] as [number, number, number],
    },
    {
      label: isId ? 'BAGI HASIL PETANI (80%)' : 'FARMER PROFIT SHARE (80%)',
      value: formatIdrCompact(totalFarmerShare),
      sub: `${isId ? 'Margin koperasi' : 'Coop margin'}: ${formatIdrCompact(totalCoopMargin)}`,
      accent: [14, 165, 233] as [number, number, number],
    },
    {
      label: isId ? 'PENDAPATAN HARIAN (7 HARI)' : '7-DAY DAILY REVENUE',
      value: formatIdrCompact(sevenDayRevenue),
      sub: `${sevenDayOrders} ${isId ? 'order' : 'orders'} · ${sevenDayHarvest.toFixed(0)} kg`,
      accent: [245, 158, 11] as [number, number, number],
    },
    {
      label: isId ? 'PENCAIRAN LUNAS (API BANK)' : 'SETTLED BANK DISBURSEMENTS',
      value: formatIdrCompact(totalSettledLedger),
      sub: `${ledger.filter((l) => l.status === 'settled').length}/${ledger.length} ${isId ? 'entri lunas' : 'settled entries'}`,
      accent: [139, 92, 246] as [number, number, number],
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = marginX + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, kpiY, cardWidth, cardHeight, 4, 4, 'FD');

    doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.rect(x, kpiY, cardWidth, 3, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 8, kpiY + 15);

    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, x + 8, kpiY + 32);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(card.sub, x + 8, kpiY + 47);
  });

  // Section 1: Monthly Sales Performance Table
  let cursorY = kpiY + cardHeight + 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isId
      ? '1. Ringkasan Performa Penjualan Bulanan & Distribusi Bagi Hasil'
      : '1. Monthly Sales Performance & Profit-Sharing Summary',
    marginX,
    cursorY,
  );

  const avgMarginPct =
    monthlySales.length > 0
      ? monthlySales.reduce((sum, m) => sum + m.marginPct, 0) / monthlySales.length
      : 0;

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [
      [
        isId ? 'Periode Bulan' : 'Month',
        isId ? 'Penjualan Kotor (IDR)' : 'Gross Sales (IDR)',
        isId ? 'Bagi Hasil Petani 80% (IDR)' : 'Farmer Share 80% (IDR)',
        isId ? 'Margin Koperasi 20% (IDR)' : 'Coop Margin 20% (IDR)',
        isId ? 'Margin (%)' : 'Margin (%)',
      ],
    ],
    body: monthlySales.map((m) => [
      m.month,
      formatIdrCompact(m.revenueIdr),
      formatIdrCompact(m.coopShareIdr),
      formatIdrCompact(Math.max(0, m.revenueIdr - m.coopShareIdr)),
      `${m.marginPct.toFixed(1)}%`,
    ]),
    foot: [
      [
        isId ? 'TOTAL KUMULATIF' : 'CUMULATIVE TOTAL',
        formatIdrCompact(totalMonthlyGross),
        formatIdrCompact(totalFarmerShare),
        formatIdrCompact(totalCoopMargin),
        `${avgMarginPct.toFixed(1)}%`,
      ],
    ],
    styles: {
      fontSize: 8,
      cellPadding: 5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  });

  // Section 2: 7-Day Daily Revenue Analytics
  cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 120) + 20;
  if (cursorY > pageHeight - 140) {
    doc.addPage();
    cursorY = 44;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isId
      ? '2. Analitik Pendapatan Harian & Volume Panen (7 Hari Terakhir)'
      : '2. Daily Revenue & Harvest Volume Analytics (Last 7 Days)',
    marginX,
    cursorY,
  );

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [
      [
        isId ? 'Tanggal' : 'Date',
        isId ? 'Pendapatan Harian (IDR)' : 'Daily Revenue (IDR)',
        isId ? 'Jumlah Pesanan' : 'Orders',
        isId ? 'Rata-Rata / Order (IDR)' : 'Avg / Order (IDR)',
        isId ? 'Volume Panen (kg)' : 'Harvest (kg)',
      ],
    ],
    body: dailyRevenue.map((d) => {
      const avgOrder = d.ordersCount > 0 ? d.revenueIdr / d.ordersCount : 0;
      return [
        d.date,
        formatIdrCompact(d.revenueIdr),
        String(d.ordersCount),
        formatIdrCompact(avgOrder),
        `${d.harvestKg.toFixed(1)} kg`,
      ];
    }),
    foot: [
      [
        isId ? 'TOTAL 7 HARI' : '7-DAY TOTAL',
        formatIdrCompact(sevenDayRevenue),
        String(sevenDayOrders),
        formatIdrCompact(sevenDayOrders > 0 ? sevenDayRevenue / sevenDayOrders : 0),
        `${sevenDayHarvest.toFixed(1)} kg`,
      ],
    ],
    styles: {
      fontSize: 8,
      cellPadding: 5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [14, 116, 144],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  });

  // Section 3: Cooperative Ledger & Instant Bank Settlements
  cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 120) + 20;
  if (cursorY > pageHeight - 130) {
    doc.addPage();
    cursorY = 44;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isId
      ? '3. Buku Besar Koperasi & Riwayat Penyelesaian API Perbankan'
      : '3. Cooperative Ledger & Instant Banking API Settlements',
    marginX,
    cursorY,
  );

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [
      [
        isId ? 'Referensi Bank' : 'Bank Ref',
        isId ? 'Anggota / Sumber' : 'Member / Source',
        isId ? 'Jenis' : 'Type',
        isId ? 'Status' : 'Status',
        isId ? 'Nominal (IDR)' : 'Amount (IDR)',
        isId ? 'Tanggal' : 'Timestamp',
      ],
    ],
    body: ledger.map((entry) => [
      entry.bankRef,
      entry.memberName,
      entry.type.replace(/_/g, ' '),
      entry.status === 'settled' ? (isId ? 'Lunas (API)' : 'Settled') : isId ? 'Menunggu' : 'Pending',
      formatIdrCompact(entry.amountIdr),
      entry.createdAt ? new Date(entry.createdAt).toLocaleDateString(isId ? 'id-ID' : 'en-US') : '-',
    ]),
    styles: {
      fontSize: 7.5,
      cellPadding: 4.5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      4: { halign: 'right' },
    },
  });

  // Add page footer to every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 32, pageWidth - marginX, pageHeight - 32);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      isId
        ? 'Dokumen ini dibuat secara lokal melalui jsPDF · Islamicity 4B Kaffah Agro-IoT'
        : 'Generated locally via jsPDF · Islamicity 4B Kaffah Agro-IoT',
      marginX,
      pageHeight - 18,
    );
    doc.text(
      `${isId ? 'Halaman' : 'Page'} ${i} / ${pageCount}`,
      pageWidth - marginX,
      pageHeight - 18,
      { align: 'right' },
    );
  }

  doc.save(`${resolvedName}.pdf`);

  return {
    filename: `${resolvedName}.pdf`,
    pageCount,
    generatedAt: now.toISOString(),
  };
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
