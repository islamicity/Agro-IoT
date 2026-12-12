import React, { useState } from 'react';
import { CheckCircle2, FileDown, FileSpreadsheet, Mail, Send, ShieldCheck, Table } from 'lucide-react';
import {
  CoopLedgerEntry,
  DailyRevenuePoint,
  HistoricalCycleRecord,
  KumbungNode,
  Language,
  MonthlySalesPoint,
  PosOrder,
  TelemetryPoint,
  WarehouseItem,
} from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import {
  exportHarvestAndFinanceCSV,
  exportSalesPerformancePDF,
  HarvestFinanceCsvScope,
} from '../../lib/exports';
import { DailyRevenueBarChart, MonthlyPerformanceChart } from '../Charts';
import { ExportToolbar } from '../ExportToolbar';
import { OfficialPdfModal } from '../OfficialPdfModal';

const FINANCE_EXPORT_COPY: Record<
  Language,
  {
    officialStampedPdf: string;
    downloadSummaryPdf: string;
    downloadCombinedCsv: string;
    summaryTitle: string;
    totalMonthlyLabel: string;
    farmerShareLabel: string;
    sevenDayRevenueLabel: string;
    settledApiLabel: string;
    downloadedPrefix: string;
    downloadedCsvPrefix: string;
    pagesWord: string;
    rowsWord: string;
    csvSectionLabel: string;
    csvCombinedBtn: string;
    csvHarvestBtn: string;
    csvFinanceBtn: string;
    harvestShortLabel: string;
    activeYieldLabel: string;
  }
> = {
  id: {
    officialStampedPdf: 'PDF Resmi Berstempel',
    downloadSummaryPdf: 'Ringkasan Cepat (PDF)',
    downloadCombinedCsv: 'Ekspor Panen & Keuangan (CSV)',
    summaryTitle: 'Ringkasan Laporan Panen & Keuangan Koperasi',
    totalMonthlyLabel: 'Akumulasi Penjualan Bulanan',
    farmerShareLabel: 'Bagi Hasil Petani (80%)',
    sevenDayRevenueLabel: 'Pendapatan 7 Hari Terakhir',
    settledApiLabel: 'Pencairan Lunas API Bank',
    downloadedPrefix: 'Laporan PDF lokal berhasil diunduh:',
    downloadedCsvPrefix: 'File CSV berhasil diunduh:',
    pagesWord: 'halaman',
    rowsWord: 'baris data',
    csvSectionLabel: 'Unduh dataset CSV terstruktur (UTF-8, siap Excel & Google Sheets):',
    csvCombinedBtn: 'Gabungan Panen & Keuangan',
    csvHarvestBtn: 'Data Panen & Siklus',
    csvFinanceBtn: 'Keuangan & Buku Besar',
    harvestShortLabel: 'panen',
    activeYieldLabel: 'est. aktif',
  },
  en: {
    officialStampedPdf: 'Official Stamped PDF',
    downloadSummaryPdf: 'Quick Summary (PDF)',
    downloadCombinedCsv: 'Export Harvest & Finance (CSV)',
    summaryTitle: 'Cooperative Harvest & Financial Report Summary',
    totalMonthlyLabel: 'Cumulative Monthly Sales',
    farmerShareLabel: 'Farmer Profit Share (80%)',
    sevenDayRevenueLabel: 'Last 7-Day Revenue',
    settledApiLabel: 'Settled Bank API Payouts',
    downloadedPrefix: 'Local PDF report downloaded:',
    downloadedCsvPrefix: 'CSV report downloaded:',
    pagesWord: 'pages',
    rowsWord: 'rows',
    csvSectionLabel: 'Download structured CSV datasets (UTF-8, Excel & Google Sheets ready):',
    csvCombinedBtn: 'Combined Harvest & Finance',
    csvHarvestBtn: 'Harvest & Cycle Data',
    csvFinanceBtn: 'Finance & Ledger',
    harvestShortLabel: 'harvest',
    activeYieldLabel: 'active est.',
  },
  ar: {
    officialStampedPdf: 'PDF رسمي مختوم',
    downloadSummaryPdf: 'ملخص سريع (PDF)',
    downloadCombinedCsv: 'تصدير الحصاد والمالية (CSV)',
    summaryTitle: 'ملخص تقارير الحصاد والمالية التعاونية',
    totalMonthlyLabel: 'إجمالي المبيعات الشهرية',
    farmerShareLabel: 'حصة أرباح المزارعين (80%)',
    sevenDayRevenueLabel: 'إيرادات آخر 7 أيام',
    settledApiLabel: 'المدفوعات البنكية المكتملة',
    downloadedPrefix: 'تم تنزيل تقرير PDF محلياً:',
    downloadedCsvPrefix: 'تم تنزيل ملف CSV بنجاح:',
    pagesWord: 'صفحات',
    rowsWord: 'سجل',
    csvSectionLabel: 'تنزيل ملفات CSV منظمة (UTF-8، متوافقة مع Excel وGoogle Sheets):',
    csvCombinedBtn: 'تقرير موحد (الحصاد والمالية)',
    csvHarvestBtn: 'بيانات الحصاد والدورات',
    csvFinanceBtn: 'المالية ودفتر الأستاذ',
    harvestShortLabel: 'حصاد',
    activeYieldLabel: 'تقدير نشط',
  },
};

interface CooperativeFinanceViewProps {
  lang: Language;
  kumbungs: KumbungNode[];
  harvestHistory: HistoricalCycleRecord[];
  telemetryHistory?: TelemetryPoint[];
  inventory?: WarehouseItem[];
  orders?: PosOrder[];
  cloudDigest?: string;
  ledger: CoopLedgerEntry[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  adminEmail: string;
  onSettleBank: (payload: {
    memberName: string;
    amountIdr: number;
    type: 'harvest_payout' | 'bank_settlement';
  }) => Promise<void>;
  onSendWeeklyEmail: (email: string) => Promise<void>;
}

export const CooperativeFinanceView: React.FC<CooperativeFinanceViewProps> = ({
  lang,
  kumbungs,
  harvestHistory,
  telemetryHistory = [],
  inventory = [],
  orders = [],
  cloudDigest,
  ledger,
  dailyRevenue,
  monthlySales,
  adminEmail,
  onSettleBank,
  onSendWeeklyEmail,
}) => {
  const t = TRANSLATIONS[lang];
  const exportCopy = FINANCE_EXPORT_COPY[lang];
  const [memberName, setMemberName] = useState('Kelompok Tani Jamur Bogor 01');
  const [amountIdr, setAmountIdr] = useState('2500000');
  const [reportEmail, setReportEmail] = useState(adminEmail || 'tamankuliner.islamicity@gmail.com');
  const [emailSentMsg, setEmailSentMsg] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [officialPdfOpen, setOfficialPdfOpen] = useState(false);

  const totalSettled = ledger
    .filter((l) => l.status === 'settled')
    .reduce((sum, l) => sum + l.amountIdr, 0);

  const totalMonthlySales = monthlySales.reduce((sum, m) => sum + m.revenueIdr, 0);
  const totalFarmerShare = monthlySales.reduce((sum, m) => sum + m.coopShareIdr, 0);
  const sevenDayRevenue = dailyRevenue.reduce((sum, d) => sum + d.revenueIdr, 0);
  const sevenDayOrders = dailyRevenue.reduce((sum, d) => sum + d.ordersCount, 0);
  const sevenDayHarvestKg = dailyRevenue.reduce((sum, d) => sum + d.harvestKg, 0);
  const activeProjectedHarvestKg = kumbungs.reduce((sum, k) => sum + k.estimatedYieldKg, 0);

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountIdr);
    if (!memberName.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    await onSettleBank({ memberName, amountIdr: numeric, type: 'harvest_payout' });
  };

  const handleWeeklyDispatch = async () => {
    await onSendWeeklyEmail(reportEmail);
    setEmailSentMsg(`Ringkasan mingguan otomatis dikirim ke ${reportEmail}`);
    setTimeout(() => setEmailSentMsg(null), 5000);
  };

  const handleDownloadSalesPdf = () => {
    const result = exportSalesPerformancePDF({
      lang,
      adminEmail: reportEmail || adminEmail || 'admin@islamicity-kaffah.id',
      dailyRevenue,
      monthlySales,
      ledger,
    });
    setExportFeedback(
      `${exportCopy.downloadedPrefix} ${result.filename} (${result.pageCount} ${exportCopy.pagesWord})`,
    );
    setTimeout(() => setExportFeedback(null), 6000);
  };

  const handleDownloadCsv = (scope: HarvestFinanceCsvScope) => {
    const result = exportHarvestAndFinanceCSV({
      lang,
      scope,
      adminEmail: reportEmail || adminEmail || 'admin@islamicity-kaffah.id',
      kumbungs,
      harvestHistory,
      dailyRevenue,
      monthlySales,
      ledger,
    });
    setExportFeedback(
      `${exportCopy.downloadedCsvPrefix} ${result.filename} (${result.rowCount} ${exportCopy.rowsWord})`,
    );
    setTimeout(() => setExportFeedback(null), 6000);
  };

  const exportRows = ledger.map((l) => ({
    referensi: l.bankRef,
    anggota: l.memberName,
    jenis: l.type,
    jumlah_idr: l.amountIdr,
    status: l.status,
    tanggal: l.createdAt,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.finance.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.finance.lead}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOfficialPdfOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{exportCopy.officialStampedPdf}</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownloadCsv('combined')}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Table className="w-3.5 h-3.5" />
            <span>{exportCopy.downloadCombinedCsv}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSalesPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{exportCopy.downloadSummaryPdf}</span>
          </button>
          <ExportToolbar
            lang={lang}
            filename="kaffah_keuangan_koperasi"
            title="Laporan Keuangan Koperasi & Penyelesaian API Perbankan"
            subtitle="Islamicity 4B Kaffah Cooperative"
            columns={[
              { header: 'Referensi Bank', key: 'referensi' },
              { header: 'Anggota / Sumber', key: 'anggota' },
              { header: 'Jenis Transaksi', key: 'jenis' },
              { header: 'Nominal (IDR)', key: 'jumlah_idr' },
              { header: 'Status', key: 'status' },
              { header: 'Waktu', key: 'tanggal' },
            ]}
            rows={exportRows}
          />
        </div>
      </div>

      {exportFeedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportFeedback}</span>
        </div>
      )}

      {/* Executive Harvest & Financial Summary Strip (Ready for Local CSV & PDF Export) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {exportCopy.summaryTitle}
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {monthlySales.length} bln · {dailyRevenue.length} hr · {harvestHistory.length} siklus ·{' '}
            {ledger.length} entri
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {exportCopy.totalMonthlyLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              Rp {totalMonthlySales.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {exportCopy.farmerShareLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Rp {totalFarmerShare.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {exportCopy.sevenDayRevenueLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
              Rp {sevenDayRevenue.toLocaleString('id-ID')}
            </p>
            <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
              {sevenDayOrders} order · {sevenDayHarvestKg.toFixed(1)} kg {exportCopy.harvestShortLabel}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {exportCopy.settledApiLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              Rp {totalSettled.toLocaleString('id-ID')}
            </p>
            <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
              {kumbungs.length} unit · {activeProjectedHarvestKg.toFixed(1)} kg {exportCopy.activeYieldLabel}
            </p>
          </div>
        </div>

        {/* Structured Harvest & Finance CSV Dataset Downloads */}
        <div className="pt-3.5 border-t border-slate-200 dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {exportCopy.csvSectionLabel}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadCsv('combined')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{exportCopy.csvCombinedBtn} (.csv)</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv('harvest')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#16202A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
              <span>{exportCopy.csvHarvestBtn} (.csv)</span>
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                {kumbungs.length + harvestHistory.length + dailyRevenue.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv('finance')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#16202A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Table className="w-3.5 h-3.5 text-sky-500" />
              <span>{exportCopy.csvFinanceBtn} (.csv)</span>
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                {monthlySales.length + dailyRevenue.length + ledger.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Revenue & Monthly Summary Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            {t.overview.revenueChartTitle}
          </h2>
          <DailyRevenueBarChart data={dailyRevenue} />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            {t.overview.monthlyChartTitle}
          </h2>
          <MonthlyPerformanceChart data={monthlySales} />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Banking Payout Form + Weekly Admin Email */}
        <div className="xl:col-span-5 space-y-6">
          <form
            onSubmit={(e) => void handleSettle(e)}
            className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                API Perbankan Instan Koperasi
              </h2>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                Rp {totalSettled.toLocaleString('id-ID')}
              </span>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Penerima Anggota Koperasi / Petani
              </label>
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Nominal Pencairan (IDR)</label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={amountIdr}
                onChange={(e) => setAmountIdr(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t.finance.settleBankBtn}</span>
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-500" />
              <span>{t.finance.weeklyReportTitle}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mengirim ringkasan analitik pendapatan, volume panen, dan peringatan stok gudang setiap minggu ke email admin.
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                value={reportEmail}
                onChange={(e) => setReportEmail(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => void handleWeeklyDispatch()}
                className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium hover:opacity-90 whitespace-nowrap"
              >
                {t.actions.sendWeeklyEmail}
              </button>
            </div>
            {emailSentMsg && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {emailSentMsg}
              </p>
            )}
          </div>
        </div>

        {/* Cooperative Ledger Table */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Buku Besar Koperasi & Transaksi Digital
            </h2>
            <span className="text-xs font-mono text-slate-500">{ledger.length} entri</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Referensi</th>
                  <th className="py-3 px-3 font-medium">Anggota / Sumber</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Nominal (IDR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono text-slate-900 dark:text-slate-100">
                      {entry.bankRef}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {entry.memberName}
                      </p>
                      <p className="text-[11px] text-slate-400">{entry.type}</p>
                    </td>
                    <td className="py-3 px-3 text-emerald-600 dark:text-emerald-400 font-medium">
                      {entry.status === 'settled' ? 'Lunas (API)' : 'Menunggu'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      Rp {entry.amountIdr.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <OfficialPdfModal
        open={officialPdfOpen}
        onClose={() => setOfficialPdfOpen(false)}
        defaultScope="combined"
        lang={lang}
        adminEmail={reportEmail || adminEmail || 'tamankuliner.islamicity@gmail.com'}
        cloudDigest={cloudDigest}
        kumbungs={kumbungs}
        harvestHistory={harvestHistory}
        telemetryHistory={telemetryHistory}
        dailyRevenue={dailyRevenue}
        monthlySales={monthlySales}
        inventory={inventory}
        orders={orders}
        ledger={ledger}
        onExportSuccess={(res) => {
          setExportFeedback(
            `${exportCopy.downloadedPrefix} ${res.documentNumber} · ${res.filename} (${res.pageCount} ${exportCopy.pagesWord})`,
          );
          setTimeout(() => setExportFeedback(null), 7000);
        }}
      />
    </div>
  );
};
