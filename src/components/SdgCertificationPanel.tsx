import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Maximize2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  KOMPOS_CERTIFICATE,
  loadSavedSdgChecks,
  SDG_CERTIFICATION_RECOMMENDATIONS,
  SDG_STORAGE_KEY,
  type SdgCode,
} from '../lib/sdgCertifications';
import type { HistoricalCycleRecord, KumbungNode, Language } from '../types/platform';

interface SdgCertificationPanelProps {
  lang: Language;
  kumbungs: KumbungNode[];
  harvestHistory: HistoricalCycleRecord[];
  onOpenOfficialPdfWithSdg?: () => void;
}

const FILTER_OPTIONS: Array<'ALL' | SdgCode> = [
  'ALL',
  'SDG 2',
  'SDG 4',
  'SDG 6',
  'SDG 8',
  'SDG 9',
  'SDG 12',
  'SDG 13',
  'SDG 17',
];

const PANEL_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    exportPdfBtn: string;
    allFilter: string;
    verifiedLabel: string;
    zoomBtn: string;
    certNoLabel: string;
    recipientLabel: string;
    issuerLabel: string;
    dateJpLabel: string;
    signatoriesLabel: string;
    directSdgsLabel: string;
    auditNoteTitle: string;
    metricFood: string;
    metricWaterClimate: string;
    metricEducation: string;
    metricEconomy: string;
    evidenceLabel: string;
    readinessLabel: string;
    showChecklist: string;
    hideChecklist: string;
    stepsDone: string;
    closeLightbox: string;
    autoChambersNote: string;
    readinessWord: string;
    certsActiveNote: string;
    jpUnit: string;
    profitShareNote: string;
  }
> = {
  id: {
    title: 'Sertifikasi & Rekomendasi Sesuai SDGs',
    subtitle:
      'Pemetaan sertifikat pelatihan KOMPOS terverifikasi dan telemetri kumbung aktif ke standar sertifikasi resmi berbasis Tujuan Pembangunan Berkelanjutan (SDGs).',
    exportPdfBtn: 'Sertakan di PDF Resmi',
    allFilter: 'Semua SDG',
    verifiedLabel: 'Sertifikat Terlampir · Dasar Kompetensi',
    zoomBtn: 'Perbesar',
    certNoLabel: 'Nomor Sertifikat',
    recipientLabel: 'Penerima / Peran',
    issuerLabel: 'Penyelenggara',
    dateJpLabel: 'Tanggal & Beban',
    signatoriesLabel: 'Penandatangan',
    directSdgsLabel: 'Kontribusi SDGs',
    auditNoteTitle: 'Catatan Verifikasi Administratif (Sebelum Audit Resmi)',
    metricFood: 'SDG 2 · Ketahanan Pangan',
    metricWaterClimate: 'SDG 6 & 13 · Air & Iklim',
    metricEducation: 'SDG 4 & 17 · Kapasitas & Mitra',
    metricEconomy: 'SDG 8 & 12 · Ekonomi & Produksi',
    evidenceLabel: 'Bukti Tersedia:',
    readinessLabel: 'Kesiapan',
    showChecklist: 'Checklist persyaratan',
    hideChecklist: 'Sembunyikan checklist',
    stepsDone: 'syarat terpenuhi',
    closeLightbox: 'Tutup pratinjau sertifikat',
    autoChambersNote: 'kumbung otomatis',
    readinessWord: 'kesiapan rata-rata',
    certsActiveNote: '1 sertifikat KOMPOS',
    jpUnit: 'JP',
    profitShareNote: 'Bagi hasil syariah 80/20',
  },
  en: {
    title: 'SDG-Aligned Certifications & Recommendations',
    subtitle:
      'Maps your verified KOMPOS training certificate and live chamber telemetry to official certification pathways aligned with UN Sustainable Development Goals.',
    exportPdfBtn: 'Include in Official PDF',
    allFilter: 'All SDGs',
    verifiedLabel: 'Attached Certificate · Competency Baseline',
    zoomBtn: 'Enlarge',
    certNoLabel: 'Certificate No.',
    recipientLabel: 'Recipient / Role',
    issuerLabel: 'Issued By',
    dateJpLabel: 'Date & Hours',
    signatoriesLabel: 'Signatories',
    directSdgsLabel: 'Direct SDGs',
    auditNoteTitle: 'Administrative Audit Notes (Before Official Submission)',
    metricFood: 'SDG 2 · Zero Hunger',
    metricWaterClimate: 'SDG 6 & 13 · Water & Climate',
    metricEducation: 'SDG 4 & 17 · Capacity & Partners',
    metricEconomy: 'SDG 8 & 12 · Economy & Production',
    evidenceLabel: 'Existing Evidence:',
    readinessLabel: 'Readiness',
    showChecklist: 'Requirements checklist',
    hideChecklist: 'Hide checklist',
    stepsDone: 'items ready',
    closeLightbox: 'Close certificate preview',
    autoChambersNote: 'automated chambers',
    readinessWord: 'avg readiness',
    certsActiveNote: '1 KOMPOS certificate',
    jpUnit: 'JP',
    profitShareNote: '80/20 Sharia profit share',
  },
  ar: {
    title: 'الشهادات والتوصيات المتوافقة مع أهداف التنمية المستدامة',
    subtitle:
      'ربط شهادة التدريب المعتمدة من KOMPOS وبيانات الاستشعار المباشرة بمسارات الاعتماد الرسمية المتوافقة مع أهداف التنمية المستدامة (SDGs).',
    exportPdfBtn: 'تضمين في PDF الرسمي',
    allFilter: 'كل الأهداف',
    verifiedLabel: 'شهادة مرفقة · أساس الكفاءة',
    zoomBtn: 'تكبير',
    certNoLabel: 'رقم الشهادة',
    recipientLabel: 'المستلم / الصفة',
    issuerLabel: 'الجهة المنظمة',
    dateJpLabel: 'التاريخ والساعات',
    signatoriesLabel: 'الموقّعون',
    directSdgsLabel: 'الأهداف المرتبطة',
    auditNoteTitle: 'ملاحظات تدقيق إدارية (قبل التقديم الرسمي)',
    metricFood: 'SDG 2 · الأمن الغذائي',
    metricWaterClimate: 'SDG 6 & 13 · المياه والمناخ',
    metricEducation: 'SDG 4 & 17 · التعليم والشراكات',
    metricEconomy: 'SDG 8 & 12 · الاقتصاد والإنتاج',
    evidenceLabel: 'الأدلة المتوفرة:',
    readinessLabel: 'الجاهزية',
    showChecklist: 'قائمة المتطلبات',
    hideChecklist: 'إخفاء القائمة',
    stepsDone: 'متطلبات مكتملة',
    closeLightbox: 'إغلاق معاينة الشهادة',
    autoChambersNote: 'غرف آلية',
    readinessWord: 'متوسط الجاهزية',
    certsActiveNote: 'شهادة KOMPOS واحدة',
    jpUnit: 'JP',
    profitShareNote: 'تقاسم أرباح شرعي 80/20',
  },
};

export const SdgCertificationPanel: React.FC<SdgCertificationPanelProps> = ({
  lang,
  kumbungs,
  harvestHistory,
  onOpenOfficialPdfWithSdg,
}) => {
  const copy = PANEL_COPY[lang] ?? PANEL_COPY.id;
  const [selectedSdg, setSelectedSdg] = useState<'ALL' | SdgCode>('ALL');
  const [checks, setChecks] = useState<Record<string, boolean>>(() => loadSavedSdgChecks());
  const [expandedId, setExpandedId] = useState<string | null>('bnsp-jamur');
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(SDG_STORAGE_KEY, JSON.stringify(checks));
    } catch {
      // Ignore storage quota errors
    }
  }, [checks]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const toggleCheck = (itemId: string) => {
    setChecks((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const metrics = useMemo(() => {
    const totalYieldKg = kumbungs.reduce((sum, k) => sum + k.estimatedYieldKg, 0);
    const avgReadiness =
      kumbungs.length > 0
        ? kumbungs.reduce((sum, k) => sum + k.harvestReadinessPct, 0) / kumbungs.length
        : 0;
    const totalWaterL = kumbungs.reduce((sum, k) => sum + k.waterSavedLiters, 0);
    const avgEnergy =
      kumbungs.length > 0
        ? kumbungs.reduce((sum, k) => sum + k.energyKwhPerKg, 0) / kumbungs.length
        : 0;
    const autoCount = kumbungs.filter((k) => k.autoMode).length;
    const allItems = SDG_CERTIFICATION_RECOMMENDATIONS.flatMap((c) => c.checklist);
    const doneItems = allItems.filter((item) => checks[item.id]).length;
    return {
      totalYieldKg,
      avgReadiness,
      totalWaterL,
      avgEnergy,
      autoCount,
      totalSteps: allItems.length,
      doneSteps: doneItems,
      overallPct: allItems.length > 0 ? Math.round((doneItems / allItems.length) * 100) : 0,
    };
  }, [kumbungs, checks]);

  const filteredCerts = useMemo(() => {
    if (selectedSdg === 'ALL') return SDG_CERTIFICATION_RECOMMENDATIONS;
    return SDG_CERTIFICATION_RECOMMENDATIONS.filter((c) => c.sdgs.includes(selectedSdg));
  }, [selectedSdg]);

  const auditNotes = KOMPOS_CERTIFICATE.auditNotes[lang] ?? KOMPOS_CERTIFICATE.auditNotes.id;

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-500 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
        </div>

        {onOpenOfficialPdfWithSdg && (
          <button
            type="button"
            onClick={onOpenOfficialPdfWithSdg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{copy.exportPdfBtn}</span>
          </button>
        )}
      </div>

      {/* Live SDG Baseline Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {copy.metricFood}
          </span>
          <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {metrics.totalYieldKg.toFixed(0)} kg
          </p>
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {metrics.avgReadiness.toFixed(0)}% {copy.readinessWord} · {harvestHistory.length} siklus
          </span>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {copy.metricWaterClimate}
          </span>
          <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
            {metrics.totalWaterL.toLocaleString('id-ID')} L
          </p>
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {metrics.avgEnergy.toFixed(2)} kWh/kg
          </span>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {copy.metricEducation}
          </span>
          <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.overallPct}%{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              ({metrics.doneSteps}/{metrics.totalSteps})
            </span>
          </p>
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {copy.certsActiveNote} · {KOMPOS_CERTIFICATE.learningHoursJp} {copy.jpUnit}
          </span>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {copy.metricEconomy}
          </span>
          <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {metrics.autoCount}/{kumbungs.length}{' '}
            <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
              {copy.autoChambersNote}
            </span>
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {copy.profitShareNote}
          </span>
        </div>
      </div>

      {/* Verified KOMPOS Certificate Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1116] p-4 items-start">
        <div className="lg:col-span-5 space-y-2">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="group relative block w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700/80 bg-[#F6F3E6] focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <img
              src={KOMPOS_CERTIFICATE.imagePath}
              alt={`${KOMPOS_CERTIFICATE.title} - ${KOMPOS_CERTIFICATE.eventTitle}`}
              className="w-full aspect-video object-contain transition-transform duration-200 group-hover:scale-[1.02]"
            />
            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-white">
              <Maximize2 className="w-3 h-3" />
              <span>{copy.zoomBtn}</span>
            </span>
          </button>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
              {copy.verifiedLabel}
            </p>
            <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {KOMPOS_CERTIFICATE.title}: “{KOMPOS_CERTIFICATE.eventTitle}”
            </h3>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2 text-xs">
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">{copy.certNoLabel}</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 break-all">
                {KOMPOS_CERTIFICATE.certificateNumber}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {copy.recipientLabel}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {KOMPOS_CERTIFICATE.recipientName} · {KOMPOS_CERTIFICATE.role}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">{copy.issuerLabel}</dt>
              <dd className="text-slate-800 dark:text-slate-200">{KOMPOS_CERTIFICATE.issuer}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">{copy.dateJpLabel}</dt>
              <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {KOMPOS_CERTIFICATE.issueDate} · {KOMPOS_CERTIFICATE.learningHoursJp} {copy.jpUnit}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {copy.signatoriesLabel}
              </dt>
              <dd className="text-slate-700 dark:text-slate-300">
                {KOMPOS_CERTIFICATE.signatories.map((s) => `${s.name} (${s.role})`).join(' · ')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {copy.directSdgsLabel}
              </dt>
              <dd className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {KOMPOS_CERTIFICATE.sdgs.join(' · ')}
              </dd>
            </div>
          </dl>

          {/* Practical Audit Findings on Attached Certificate */}
          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.auditNoteTitle}</span>
            </p>
            <ul className="space-y-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 list-disc pl-4">
              {auditNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* SDG Goal Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = selectedSdg === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => setSelectedSdg(opt)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-[#0B1116] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {opt === 'ALL' ? copy.allFilter : opt}
            </button>
          );
        })}
      </div>

      {/* SDG Certification Recommendations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredCerts.map((cert) => {
          const doneCount = cert.checklist.filter((item) => checks[item.id]).length;
          const totalCount = cert.checklist.length;
          const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
          const isExpanded = expandedId === cert.id;
          const horizonColor =
            cert.horizon === 'short'
              ? 'text-emerald-700 dark:text-emerald-400'
              : cert.horizon === 'medium'
                ? 'text-sky-700 dark:text-sky-400'
                : 'text-slate-600 dark:text-slate-400';

          return (
            <div
              key={cert.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D141B] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                      {cert.sdgs.join(' · ')}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {cert.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {cert.authority}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${horizonColor}`}
                  >
                    {cert.horizonLabel[lang] ?? cert.horizonLabel.id}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {cert.rationale[lang] ?? cert.rationale.id}
                </p>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {copy.evidenceLabel}{' '}
                  </span>
                  {cert.kaffahEvidence[lang] ?? cert.kaffahEvidence.id}
                </p>
              </div>

              <div className="space-y-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800/80">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {doneCount}/{totalCount} {copy.stepsDone}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {copy.readinessLabel} {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-emerald-500 transition-all duration-200 ${
                        pct >= 100
                          ? 'w-full'
                          : pct >= 75
                            ? 'w-3/4'
                            : pct >= 66
                              ? 'w-2/3'
                              : pct >= 50
                                ? 'w-1/2'
                                : pct >= 33
                                  ? 'w-1/3'
                                  : pct >= 25
                                    ? 'w-1/4'
                                    : pct > 0
                                      ? 'w-1/6'
                                      : 'w-0'
                      }`}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : cert.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                >
                  <span>{isExpanded ? copy.hideChecklist : copy.showChecklist}</span>
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {isExpanded && (
                  <ul className="space-y-1.5 pt-1">
                    {cert.checklist.map((item) => {
                      const checked = Boolean(checks[item.id]);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            onClick={() => toggleCheck(item.id)}
                            className="w-full text-left flex items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1116]'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span
                              className={`text-xs leading-snug ${
                                checked
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {item.label[lang] ?? item.label.id}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Full-Resolution Certificate Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label={KOMPOS_CERTIFICATE.eventTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
        >
          <div className="relative max-w-5xl w-full rounded-xl border border-slate-700 bg-[#0D131A] p-3 space-y-2.5 shadow-2xl">
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-100 truncate">
                  {KOMPOS_CERTIFICATE.title}: “{KOMPOS_CERTIFICATE.eventTitle}”
                </p>
                <p className="text-[11px] font-mono text-slate-400 truncate">
                  {KOMPOS_CERTIFICATE.certificateNumber} · {KOMPOS_CERTIFICATE.issuer}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label={copy.closeLightbox}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-lg overflow-hidden bg-[#F6F3E6]">
              <img
                src={KOMPOS_CERTIFICATE.imagePath}
                alt={`${KOMPOS_CERTIFICATE.title} - ${KOMPOS_CERTIFICATE.eventTitle}`}
                className="w-full max-h-[78vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
