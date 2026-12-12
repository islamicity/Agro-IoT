import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  buildDocumentNumberPreview,
  exportOfficialStampedPDF,
  OfficialReportScope,
  OfficialStampedPdfResult,
  renderDigitalStampDataUrl,
} from '../lib/officialPdf';
import type {
  CoopLedgerEntry,
  DailyRevenuePoint,
  HistoricalCycleRecord,
  KumbungNode,
  Language,
  MonthlySalesPoint,
  PosOrder,
  TelemetryPoint,
  WarehouseItem,
} from '../types/platform';

interface OfficialPdfModalProps {
  open: boolean;
  onClose: () => void;
  defaultScope?: OfficialReportScope;
  defaultIncludeSdg?: boolean;
  lang: Language;
  adminEmail: string;
  cloudDigest?: string;
  kumbungs: KumbungNode[];
  harvestHistory: HistoricalCycleRecord[];
  telemetryHistory: TelemetryPoint[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  inventory: WarehouseItem[];
  orders: PosOrder[];
  ledger: CoopLedgerEntry[];
  onExportSuccess?: (result: OfficialStampedPdfResult) => void;
}

const MODAL_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    scopeLabel: string;
    scopes: Record<OfficialReportScope, { label: string; desc: string }>;
    signerName: string;
    signerTitle: string;
    issueCity: string;
    periodLabel: string;
    officialNote: string;
    officialNotePlaceholder: string;
    includeSdgLabel: string;
    includeSdgHint: string;
    sealPreviewTitle: string;
    docNumberLabel: string;
    securityNote: string;
    arabicLatinHint: string;
    includedLabel: string;
    chambersUnit: string;
    cyclesUnit: string;
    ordersUnit: string;
    ledgerUnit: string;
    cancelBtn: string;
    downloadBtn: string;
    generatingBtn: string;
    successTitle: string;
    copyHash: string;
    copiedHash: string;
    pagesWord: string;
    errorFallback: string;
  }
> = {
  id: {
    title: 'Ekspor Dokumen PDF Resmi Berstempel Digital',
    subtitle:
      'Terbitkan laporan resmi berkop koperasi lengkap dengan stempel digital, nomor dokumen, kode QR verifikasi, dan hash integritas SHA-256.',
    scopeLabel: 'Cakupan Dokumen Resmi',
    scopes: {
      combined: {
        label: 'Operasional & Keuangan',
        desc: 'Paket lengkap kumbung IoT, panen, stok gudang, penjualan, dan buku besar.',
      },
      operational: {
        label: 'Ringkasan Operasional',
        desc: 'Kumbung aktif, siklus panen historis, stok gudang, dan ringkasan pesanan.',
      },
      financial: {
        label: 'Laporan Keuangan Koperasi',
        desc: 'Penjualan bulanan, bagi hasil 80/20, pendapatan 7 hari, dan buku besar bank.',
      },
    },
    signerName: 'Nama Penandatangan',
    signerTitle: 'Jabatan Resmi',
    issueCity: 'Kota Pengesahan',
    periodLabel: 'Periode Laporan',
    officialNote: 'Catatan Resmi (Opsional)',
    officialNotePlaceholder: 'Mis. Laporan evaluasi rapat anggota bulanan koperasi',
    includeSdgLabel: 'Sertakan lampiran sertifikat KOMPOS & peta kesiapan SDGs',
    includeSdgHint: 'Menyematkan gambar sertifikat Sekolah Tani (2 JP) dan tabel 6 rekomendasi sertifikasi SDGs.',
    sealPreviewTitle: 'Pratinjau Stempel Digital',
    docNumberLabel: 'Format No. Dokumen',
    securityNote: 'Sidik jari SHA-256 dan QR verifikasi dibuat otomatis saat file diunduh.',
    arabicLatinHint: '',
    includedLabel: 'Data tercakup',
    chambersUnit: 'kumbung',
    cyclesUnit: 'siklus',
    ordersUnit: 'order',
    ledgerUnit: 'entri kas',
    cancelBtn: 'Tutup',
    downloadBtn: 'Unduh PDF Resmi (.pdf)',
    generatingBtn: 'Menyusun & Menstempel PDF...',
    successTitle: 'Dokumen PDF resmi berhasil diunduh',
    copyHash: 'Salin SHA-256',
    copiedHash: 'Tersalin',
    pagesWord: 'halaman',
    errorFallback: 'Gagal membuat dokumen PDF resmi. Silakan coba lagi.',
  },
  en: {
    title: 'Export Official Digitally Stamped PDF',
    subtitle:
      'Generate a formal cooperative letterhead report sealed with a digital stamp, document ID, verification QR code, and SHA-256 integrity hash.',
    scopeLabel: 'Official Report Scope',
    scopes: {
      combined: {
        label: 'Operational & Financial',
        desc: 'Complete package covering IoT chambers, harvest, inventory, sales, and ledger.',
      },
      operational: {
        label: 'Operational Summary',
        desc: 'Active chambers, historical harvest cycles, stock valuation, and orders.',
      },
      financial: {
        label: 'Cooperative Financials',
        desc: 'Monthly sales, 80/20 profit share, 7-day revenue, and banking ledger.',
      },
    },
    signerName: 'Authorized Signer Name',
    signerTitle: 'Official Title',
    issueCity: 'City of Issuance',
    periodLabel: 'Reporting Period',
    officialNote: 'Official Note (Optional)',
    officialNotePlaceholder: 'e.g. Monthly cooperative board review package',
    includeSdgLabel: 'Include KOMPOS certificate & SDG readiness annex',
    includeSdgHint: 'Embeds the Farmer School certificate (2 JP) thumbnail and 6 SDG certification recommendations.',
    sealPreviewTitle: 'Digital Stamp Preview',
    docNumberLabel: 'Document No. Format',
    securityNote: 'SHA-256 fingerprint and verification QR code are sealed on download.',
    arabicLatinHint: '',
    includedLabel: 'Included records',
    chambersUnit: 'chambers',
    cyclesUnit: 'cycles',
    ordersUnit: 'orders',
    ledgerUnit: 'ledger entries',
    cancelBtn: 'Close',
    downloadBtn: 'Download Official PDF',
    generatingBtn: 'Sealing & Generating PDF...',
    successTitle: 'Official PDF report downloaded',
    copyHash: 'Copy SHA-256',
    copiedHash: 'Copied',
    pagesWord: 'pages',
    errorFallback: 'Failed to generate the official PDF. Please try again.',
  },
  ar: {
    title: 'تصدير مستند PDF رسمي بختم رقمي',
    subtitle:
      'إنشاء تقرير رسمي بترويسة التعاونية ومزوّد بختم رقمي ورقم مستند ورمز QR للتحقق وبصمة SHA-256.',
    scopeLabel: 'نطاق التقرير الرسمي',
    scopes: {
      combined: {
        label: 'تشغيلي ومالي شامل',
        desc: 'ملخص غرف الاستزراع والحصاد والمخزون والمبيعات ودفتر الأستاذ.',
      },
      operational: {
        label: 'الملخص التشغيلي',
        desc: 'الغرف النشطة وسجل دورات الحصاد والمخزون والطلبات.',
      },
      financial: {
        label: 'التقرير المالي التعاوني',
        desc: 'المبيعات الشهرية وتوزيع الأرباح 80/20 والإيرادات ودفتر الأستاذ.',
      },
    },
    signerName: 'اسم المفوّض بالتوقيع',
    signerTitle: 'الصفة الرسمية',
    issueCity: 'مدينة الإصدار',
    periodLabel: 'فترة التقرير',
    officialNote: 'ملاحظة رسمية (اختياري)',
    officialNotePlaceholder: 'مثال: تقرير المراجعة الشهرية لمجلس التعاونية',
    includeSdgLabel: 'إرفاق شهادة KOMPOS وخارطة جاهزية SDGs',
    includeSdgHint: 'تضمين صورة الشهادة التدريبية (2 JP) وجدول توصيات الشهادات المتوافقة مع أهداف التنمية المستدامة.',
    sealPreviewTitle: 'معاينة الختم الرقمي',
    docNumberLabel: 'صيغة رقم المستند',
    securityNote: 'يتم توليد بصمة SHA-256 ورمز QR للتحقق تلقائياً عند التنزيل.',
    arabicLatinHint: 'ملاحظة: يُصدر ملف PDF بتسميات إنجليزية/لاتينية قياسية لضمان وضوح الطباعة والخطوط.',
    includedLabel: 'البيانات المشمولة',
    chambersUnit: 'غرف',
    cyclesUnit: 'دورات',
    ordersUnit: 'طلبات',
    ledgerUnit: 'قيود',
    cancelBtn: 'إغلاق',
    downloadBtn: 'تنزيل PDF الرسمي',
    generatingBtn: 'جارٍ الختم وإنشاء PDF...',
    successTitle: 'تم تنزيل مستند PDF الرسمي بنجاح',
    copyHash: 'نسخ SHA-256',
    copiedHash: 'تم النسخ',
    pagesWord: 'صفحات',
    errorFallback: 'تعذر إنشاء ملف PDF الرسمي. يرجى المحاولة مرة أخرى.',
  },
};

export const OfficialPdfModal: React.FC<OfficialPdfModalProps> = ({
  open,
  onClose,
  defaultScope = 'combined',
  defaultIncludeSdg = false,
  lang,
  adminEmail,
  cloudDigest,
  kumbungs,
  harvestHistory,
  telemetryHistory,
  dailyRevenue,
  monthlySales,
  inventory,
  orders,
  ledger,
  onExportSuccess,
}) => {
  const copy = MODAL_COPY[lang] ?? MODAL_COPY.id;
  const isId = lang === 'id';

  const defaultPeriod = useMemo(() => {
    return new Date().toLocaleDateString(isId ? 'id-ID' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [isId]);

  const [scope, setScope] = useState<OfficialReportScope>(defaultScope);
  const [signerName, setSignerName] = useState('H. Ahmad Fauzi, M.Ag.');
  const [signerTitle, setSignerTitle] = useState(
    isId ? 'Ketua Pengurus Koperasi 4B Kaffah' : 'Chairman, 4B Kaffah Cooperative',
  );
  const [issueCity, setIssueCity] = useState('Bogor, Jawa Barat');
  const [periodLabel, setPeriodLabel] = useState(defaultPeriod);
  const [officialNote, setOfficialNote] = useState('');
  const [includeSdg, setIncludeSdg] = useState(defaultIncludeSdg);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<OfficialStampedPdfResult | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    if (open) {
      setScope(defaultScope);
      setIncludeSdg(defaultIncludeSdg);
      setErrorMsg(null);
      setLastResult(null);
      setCopiedHash(false);
    }
  }, [open, defaultScope, defaultIncludeSdg]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !generating) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, generating, onClose]);

  const stampPreviewUrl = useMemo(() => {
    if (!open) return null;
    const now = new Date();
    const shortDate = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
    return renderDigitalStampDataUrl({
      docShortCode: lastResult ? `ID ${lastResult.sha256Hash.slice(0, 6)}` : 'SHA-256',
      dateLabel: shortDate,
      isId,
    });
  }, [open, isId, lastResult]);

  const docNumberPreview = useMemo(() => buildDocumentNumberPreview(scope), [scope]);

  if (!open) return null;

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    setGenerating(true);
    setErrorMsg(null);
    try {
      const result = await exportOfficialStampedPDF({
        lang,
        scope,
        adminEmail,
        signerName,
        signerTitle,
        issueCity,
        periodLabel,
        officialNote,
        cloudDigest,
        kumbungs,
        harvestHistory,
        telemetryHistory,
        dailyRevenue,
        monthlySales,
        inventory,
        orders,
        ledger,
        includeSdgCertificate: includeSdg,
      });
      setLastResult(result);
      onExportSuccess?.(result);
    } catch {
      setErrorMsg(copy.errorFallback);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyHash = async () => {
    if (!lastResult) return;
    try {
      await navigator.clipboard.writeText(lastResult.sha256Hash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2500);
    } catch {
      setCopiedHash(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-pdf-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !generating) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111921] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="official-pdf-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {copy.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={onClose}
            aria-label={copy.cancelBtn}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="p-6 space-y-5">
          {/* Scope Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {copy.scopeLabel}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['combined', 'operational', 'financial'] as OfficialReportScope[]).map((option) => {
                const active = scope === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setScope(option)}
                    className={`text-left rounded-xl border p-3 transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/8 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1116] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold">{copy.scopes[option].label}</p>
                    <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {copy.scopes[option].desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Metadata Form + Live Stamp Preview */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-7 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {copy.signerName}
                </label>
                <input
                  type="text"
                  required
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {copy.signerTitle}
                </label>
                <input
                  type="text"
                  required
                  value={signerTitle}
                  onChange={(e) => setSignerTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {copy.issueCity}
                  </label>
                  <input
                    type="text"
                    required
                    value={issueCity}
                    onChange={(e) => setIssueCity(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {copy.periodLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {copy.officialNote}
                </label>
                <input
                  type="text"
                  value={officialNote}
                  onChange={(e) => setOfficialNote(e.target.value)}
                  placeholder={copy.officialNotePlaceholder}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="button"
                role="checkbox"
                aria-checked={includeSdg}
                onClick={() => setIncludeSdg((prev) => !prev)}
                className="w-full text-left flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1116] px-3 py-2.5 hover:border-emerald-500/40 transition-colors"
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                    includeSdg
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#111921]'
                  }`}
                >
                  {includeSdg && <Check className="w-3 h-3" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-slate-800 dark:text-slate-200">
                    {copy.includeSdgLabel}
                  </span>
                  <span className="block mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {copy.includeSdgHint}
                  </span>
                </span>
              </button>
            </div>

            {/* Authentic Circular Digital Seal Preview */}
            <div className="md:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1116] p-4 flex flex-col items-center text-center space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{copy.sealPreviewTitle}</span>
              </div>
              {stampPreviewUrl && (
                <div className="w-32 h-32 rounded-lg bg-white p-1.5 border border-slate-200 flex items-center justify-center">
                  <img
                    src={stampPreviewUrl}
                    alt={copy.sealPreviewTitle}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="w-full pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {copy.docNumberLabel}
                </p>
                <p className="text-[11px] font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {lastResult ? lastResult.documentNumber : `${docNumberPreview}XX`}
                </p>
                <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {copy.securityNote}
                </p>
              </div>
            </div>
          </div>

          {copy.arabicLatinHint && (
            <p className="text-[11px] text-amber-700 dark:text-amber-400">{copy.arabicLatinHint}</p>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          {lastResult && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{copy.successTitle}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyHash()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-500/35 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 whitespace-nowrap shrink-0"
                >
                  {copiedHash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedHash ? copy.copiedHash : copy.copyHash}</span>
                </button>
              </div>
              <p className="font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-200 break-all">
                {lastResult.filename} ({lastResult.pageCount} {copy.pagesWord})
              </p>
              <p className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400 break-all">
                SHA-256: {lastResult.sha256Hash}
              </p>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {copy.includedLabel}: {kumbungs.length} {copy.chambersUnit} · {harvestHistory.length}{' '}
              {copy.cyclesUnit} · {orders.length} {copy.ordersUnit} · {ledger.length}{' '}
              {copy.ledgerUnit}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={generating}
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={generating}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{copy.generatingBtn}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{copy.downloadBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
