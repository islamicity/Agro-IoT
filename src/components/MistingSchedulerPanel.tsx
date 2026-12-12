import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  MoonStar,
  Play,
  RotateCcw,
  Save,
  Square,
  Timer,
} from 'lucide-react';
import {
  buildDailyMistingTimeline,
  DEFAULT_MISTING_SCHEDULE,
  formatCountdownClock,
  formatDurationCompact,
  resolveScheduleGeoReference,
  TIMEZONE_LABELS,
} from '../lib/mistingScheduler';
import type {
  KumbungNode,
  Language,
  MistingScheduleConfig,
  MistingScheduleMode,
  MistingScheduleRunLog,
  PrayerCalculationMethod,
  PrayerName,
} from '../types/platform';

export interface ActiveMistingCycle {
  slotLabel: string;
  startedAt: number;
  endsAt: number;
  chamberIds: string[];
  chamberNames: string[];
}

interface MistingSchedulerPanelProps {
  lang: Language;
  kumbungs: KumbungNode[];
  schedule: MistingScheduleConfig;
  runLogs: MistingScheduleRunLog[];
  activeCycle: ActiveMistingCycle | null;
  onSaveSchedule: (next: MistingScheduleConfig) => void;
  onTriggerNow: (slotLabel: string, durationSeconds: number, mode: 'manual_test') => void;
  onStopActiveCycle: () => void;
  onClearLogs: () => void;
}

const INTERVAL_PRESETS = [1, 2, 3, 4, 6, 8, 12];

const SCHEDULER_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    autoOn: string;
    autoOff: string;
    modePrayer: string;
    modeInterval: string;
    tileClock: string;
    tileNext: string;
    tileActiveCycle: string;
    tileDailyQuota: string;
    tileGuard: string;
    inPrefix: string;
    pausedNote: string;
    noActiveSlots: string;
    cyclesUnit: string;
    perDaySuffix: string;
    skipAboveLabel: string;
    allChambers: string;
    targetChambersLabel: string;
    methodLabel: string;
    timezoneLabel: string;
    guardInputLabel: string;
    colPrayer: string;
    colBaseTime: string;
    colOffset: string;
    colTriggerTime: string;
    colDuration: string;
    colStatus: string;
    stateNext: string;
    stateUpcoming: string;
    statePast: string;
    stateDisabled: string;
    runSlotBtn: string;
    intervalHoursLabel: string;
    intervalStartLabel: string;
    intervalEndLabel: string;
    intervalDurationLabel: string;
    hoursUnit: string;
    generatedTimelineLabel: string;
    saveBtn: string;
    testNowBtn: string;
    stopBtn: string;
    resetBtn: string;
    savedFeedback: string;
    unsavedHint: string;
    manualTestLabel: string;
    logsTitle: string;
    clearLogsBtn: string;
    logStatusExecuted: string;
    logStatusCompleted: string;
    logStatusSkipped: string;
    remainingSuffix: string;
    elevUnit: string;
  }
> = {
  id: {
    title: 'Penjadwalan Otomatis Penyiraman Misting',
    subtitle:
      'Atur otomatisasi kabut kumbung mengikuti waktu sholat astronomis lokal (hisab sesuai koordinat kumbung) atau interval harian berkala.',
    autoOn: 'Jadwal Aktif',
    autoOff: 'Jadwal Nonaktif',
    modePrayer: 'Waktu Sholat',
    modeInterval: 'Interval Harian',
    tileClock: 'Jam Zona Aktif',
    tileNext: 'Jadwal Berikutnya',
    tileActiveCycle: 'Penyiraman Berjalan',
    tileDailyQuota: 'Siklus Aktif / Hari',
    tileGuard: 'Proteksi Kelembapan',
    inPrefix: 'dalam',
    pausedNote: 'Otomasi dijeda',
    noActiveSlots: 'Tidak ada slot aktif',
    cyclesUnit: 'siklus',
    perDaySuffix: '/ hari',
    skipAboveLabel: 'Lewati jika RH ≥',
    allChambers: 'Semua Kumbung',
    targetChambersLabel: 'Target Kumbung',
    methodLabel: 'Metode Hisab',
    timezoneLabel: 'Zona Waktu',
    guardInputLabel: 'Batas Lewati RH (%)',
    colPrayer: 'Waktu Sholat',
    colBaseTime: 'Jadwal Hisab',
    colOffset: 'Offset (menit)',
    colTriggerTime: 'Waktu Siram',
    colDuration: 'Durasi (detik)',
    colStatus: 'Status & Uji',
    stateNext: 'Berikutnya',
    stateUpcoming: 'Terjadwal',
    statePast: 'Lewat hari ini',
    stateDisabled: 'Nonaktif',
    runSlotBtn: 'Jalankan',
    intervalHoursLabel: 'Interval (Jam)',
    intervalStartLabel: 'Jam Mulai',
    intervalEndLabel: 'Jam Selesai',
    intervalDurationLabel: 'Durasi Siram (detik)',
    hoursUnit: 'jam',
    generatedTimelineLabel: 'Pratinjau Jadwal Harian Terbentuk',
    saveBtn: 'Simpan Jadwal',
    testNowBtn: 'Uji Siram Sekarang',
    stopBtn: 'Hentikan Siklus',
    resetBtn: 'Reset Default',
    savedFeedback: 'Jadwal otomatisasi misting tersimpan dan aktif dipantau.',
    unsavedHint: 'Ada perubahan belum disimpan',
    manualTestLabel: 'Uji Manual Misting',
    logsTitle: 'Riwayat Eksekusi Otomatis Terbaru',
    clearLogsBtn: 'Bersihkan',
    logStatusExecuted: 'Berjalan',
    logStatusCompleted: 'Selesai',
    logStatusSkipped: 'Dilewati (RH tinggi)',
    remainingSuffix: 'tersisa',
    elevUnit: 'm dpl',
  },
  en: {
    title: 'Automated Misting Schedule',
    subtitle:
      'Automate chamber misting using local astronomical prayer times calculated from chamber coordinates or recurring daily intervals.',
    autoOn: 'Schedule Active',
    autoOff: 'Schedule Paused',
    modePrayer: 'Prayer Times',
    modeInterval: 'Daily Interval',
    tileClock: 'Active Zone Clock',
    tileNext: 'Next Scheduled Cycle',
    tileActiveCycle: 'Misting in Progress',
    tileDailyQuota: 'Active Cycles / Day',
    tileGuard: 'Humidity Safety Guard',
    inPrefix: 'in',
    pausedNote: 'Automation paused',
    noActiveSlots: 'No active slots',
    cyclesUnit: 'cycles',
    perDaySuffix: '/ day',
    skipAboveLabel: 'Skip when RH ≥',
    allChambers: 'All Chambers',
    targetChambersLabel: 'Target Chambers',
    methodLabel: 'Calculation Method',
    timezoneLabel: 'Time Zone',
    guardInputLabel: 'Skip RH Threshold (%)',
    colPrayer: 'Prayer',
    colBaseTime: 'Astronomical Time',
    colOffset: 'Offset (min)',
    colTriggerTime: 'Trigger Time',
    colDuration: 'Duration (sec)',
    colStatus: 'Status & Run',
    stateNext: 'Up next',
    stateUpcoming: 'Scheduled',
    statePast: 'Passed today',
    stateDisabled: 'Disabled',
    runSlotBtn: 'Run',
    intervalHoursLabel: 'Interval (Hours)',
    intervalStartLabel: 'Start Time',
    intervalEndLabel: 'End Time',
    intervalDurationLabel: 'Spray Duration (sec)',
    hoursUnit: 'h',
    generatedTimelineLabel: 'Generated Daily Timeline',
    saveBtn: 'Save Schedule',
    testNowBtn: 'Test Mist Now',
    stopBtn: 'Stop Cycle',
    resetBtn: 'Reset Defaults',
    savedFeedback: 'Automated misting schedule saved and armed.',
    unsavedHint: 'Unsaved changes',
    manualTestLabel: 'Manual Misting Test',
    logsTitle: 'Recent Automated Execution Log',
    clearLogsBtn: 'Clear',
    logStatusExecuted: 'Running',
    logStatusCompleted: 'Completed',
    logStatusSkipped: 'Skipped (high RH)',
    remainingSuffix: 'left',
    elevUnit: 'm elev',
  },
  ar: {
    title: 'جدولة الرش الضبابي التلقائي',
    subtitle:
      'أتمتة ترطيب بيوت الفطر وفق مواقيت الصلاة الفلكية المحلية حسب إحداثيات البيوت أو عبر فترات زمنية يومية منتظمة.',
    autoOn: 'الجدولة مفعّلة',
    autoOff: 'الجدولة متوقفة',
    modePrayer: 'مواقيت الصلاة',
    modeInterval: 'فترة يومية',
    tileClock: 'الساعة المحلية',
    tileNext: 'الدورة القادمة',
    tileActiveCycle: 'الرش قيد التشغيل',
    tileDailyQuota: 'الدورات اليومية',
    tileGuard: 'حماية الرطوبة',
    inPrefix: 'بعد',
    pausedNote: 'متوقف مؤقتاً',
    noActiveSlots: 'لا توجد فترات نشطة',
    cyclesUnit: 'دورات',
    perDaySuffix: '/ يوم',
    skipAboveLabel: 'تخطي إذا كانت الرطوبة ≥',
    allChambers: 'جميع البيوت',
    targetChambersLabel: 'البيوت المستهدفة',
    methodLabel: 'طريقة الحساب',
    timezoneLabel: 'المنطقة الزمنية',
    guardInputLabel: 'حد التخطي للرطوبة (%)',
    colPrayer: 'الصلاة',
    colBaseTime: 'الوقت الفلكي',
    colOffset: 'الإزاحة (دقيقة)',
    colTriggerTime: 'وقت التشغيل',
    colDuration: 'المدة (ثانية)',
    colStatus: 'الحالة والتجربة',
    stateNext: 'التالي',
    stateUpcoming: 'مجدول',
    statePast: 'انتهى اليوم',
    stateDisabled: 'معطّل',
    runSlotBtn: 'تشغيل',
    intervalHoursLabel: 'الفاصل (ساعات)',
    intervalStartLabel: 'وقت البدء',
    intervalEndLabel: 'وقت الانتهاء',
    intervalDurationLabel: 'مدة الرش (ثانية)',
    hoursUnit: 'س',
    generatedTimelineLabel: 'الجدول اليومي الناتج',
    saveBtn: 'حفظ الجدول',
    testNowBtn: 'تشغيل تجريبي الآن',
    stopBtn: 'إيقاف الدورة',
    resetBtn: 'استعادة الافتراضي',
    savedFeedback: 'تم حفظ جدول الرش التلقائي وتفعيله.',
    unsavedHint: 'تغييرات غير محفوظة',
    manualTestLabel: 'تجربة رش يدوية',
    logsTitle: 'سجل التشغيل التلقائي الأخير',
    clearLogsBtn: 'مسح',
    logStatusExecuted: 'يعمل',
    logStatusCompleted: 'مكتمل',
    logStatusSkipped: 'تم التخطي (رطوبة عالية)',
    remainingSuffix: 'متبقٍ',
    elevUnit: 'م',
  },
};

export const MistingSchedulerPanel: React.FC<MistingSchedulerPanelProps> = ({
  lang,
  kumbungs,
  schedule,
  runLogs,
  activeCycle,
  onSaveSchedule,
  onTriggerNow,
  onStopActiveCycle,
  onClearLogs,
}) => {
  const copy = SCHEDULER_COPY[lang] ?? SCHEDULER_COPY.id;
  const [draft, setDraft] = useState<MistingScheduleConfig>(schedule);
  const [now, setNow] = useState<Date>(() => new Date());
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setDraft(schedule);
  }, [schedule]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(schedule),
    [draft, schedule],
  );

  const geo = useMemo(
    () => resolveScheduleGeoReference(kumbungs, draft.targetKumbungIds, lang),
    [kumbungs, draft.targetKumbungIds, lang],
  );

  const timeline = useMemo(
    () => buildDailyMistingTimeline({ config: draft, now, geo, lang }),
    [draft, now, geo, lang],
  );

  const tzTag = TIMEZONE_LABELS[draft.timezoneOffsetHours] ?? `UTC+${draft.timezoneOffsetHours}`;
  const remainingCycleSec = activeCycle
    ? Math.max(0, Math.ceil((activeCycle.endsAt - now.getTime()) / 1000))
    : 0;

  const targetCountLabel =
    draft.targetKumbungIds.length === 0
      ? `${copy.allChambers} (${kumbungs.length})`
      : `${draft.targetKumbungIds.length}/${kumbungs.length}`;

  const updatePrayerSlot = (
    prayer: PrayerName,
    patch: Partial<{ enabled: boolean; offsetMinutes: number; durationSeconds: number }>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      prayerSlots: prev.prayerSlots.map((slot) =>
        slot.prayer === prayer ? { ...slot, ...patch } : slot,
      ),
    }));
  };

  const toggleChamberTarget = (kumbungId: string) => {
    setDraft((prev) => {
      if (prev.targetKumbungIds.length === 0) {
        return { ...prev, targetKumbungIds: [kumbungId] };
      }
      const exists = prev.targetKumbungIds.includes(kumbungId);
      const next = exists
        ? prev.targetKumbungIds.filter((id) => id !== kumbungId)
        : [...prev.targetKumbungIds, kumbungId];
      if (next.length === 0 || next.length >= kumbungs.length) {
        return { ...prev, targetKumbungIds: [] };
      }
      return { ...prev, targetKumbungIds: next };
    });
  };

  const handleSetMode = (mode: MistingScheduleMode) => {
    setDraft((prev) => ({ ...prev, mode }));
  };

  const handleToggleMaster = () => {
    const next = { ...draft, enabled: !draft.enabled };
    setDraft(next);
    onSaveSchedule(next);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    onSaveSchedule(draft);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3500);
  };

  const handleReset = () => {
    setDraft(DEFAULT_MISTING_SCHEDULE);
    onSaveSchedule(DEFAULT_MISTING_SCHEDULE);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3500);
  };

  const defaultTestDuration =
    draft.mode === 'interval'
      ? draft.intervalDurationSeconds
      : timeline.nextSlot?.durationSeconds ?? 90;

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5"
    >
      {/* Header & Mode Switch */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-emerald-500 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700/80 p-0.5 bg-slate-50 dark:bg-[#0B1116]">
            <button
              type="button"
              onClick={() => handleSetMode('prayer')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                draft.mode === 'prayer'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MoonStar className="w-3.5 h-3.5" />
              <span>{copy.modePrayer}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetMode('interval')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                draft.mode === 'interval'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>{copy.modeInterval}</span>
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={draft.enabled}
            onClick={handleToggleMaster}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              draft.enabled
                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1116] text-slate-500 dark:text-slate-400'
            }`}
          >
            {draft.enabled ? copy.autoOn : copy.autoOff}
          </button>
        </div>
      </div>

      {/* Live Zone Clock & Countdown Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {copy.tileClock} ({tzTag})
          </span>
          <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {timeline.clock.formattedTime}
          </p>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {geo.label} · {geo.elevationM} {copy.elevUnit}
          </span>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {activeCycle ? copy.tileActiveCycle : copy.tileNext}
          </span>
          {activeCycle ? (
            <>
              <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                {formatDurationCompact(remainingCycleSec, lang)} {copy.remainingSuffix}
              </p>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeCycle.slotLabel}
              </span>
            </>
          ) : !draft.enabled ? (
            <>
              <p className="mt-0.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                {copy.pausedNote}
              </p>
              <span className="block text-[11px] font-mono tabular-nums text-slate-400">
                {timeline.nextSlot ? `${timeline.nextSlot.label} · ${timeline.nextSlot.triggerTime}` : '—'}
              </span>
            </>
          ) : timeline.nextSlot && timeline.secondsUntilNext !== null ? (
            <>
              <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {timeline.nextSlot.triggerTime} {tzTag}
              </p>
              <span className="block text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                {timeline.nextSlot.label} · {copy.inPrefix}{' '}
                {formatCountdownClock(timeline.secondsUntilNext, lang)}
              </span>
            </>
          ) : (
            <p className="mt-0.5 text-sm font-medium text-slate-400">{copy.noActiveSlots}</p>
          )}
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {copy.tileDailyQuota}
          </span>
          <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {timeline.enabledSlotCount} {copy.cyclesUnit}
          </p>
          <span className="block text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {formatDurationCompact(timeline.totalDailyDurationSeconds, lang)} {copy.perDaySuffix}
          </span>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-2.5">
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {copy.tileGuard}
          </span>
          <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
            RH ≥ {draft.skipIfHumidityAbovePct}%
          </p>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {targetCountLabel}
          </span>
        </div>
      </div>

      {/* Target Chamber Picker & Calculation Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className={draft.mode === 'prayer' ? 'lg:col-span-6 space-y-1.5' : 'lg:col-span-7 space-y-1.5'}>
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.targetChambersLabel}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, targetKumbungIds: [] }))}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                draft.targetKumbungIds.length === 0
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {copy.allChambers}
            </button>
            {kumbungs.map((node) => {
              const selected =
                draft.targetKumbungIds.length > 0 && draft.targetKumbungIds.includes(node.id);
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => toggleChamberTarget(node.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {node.name}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={
            draft.mode === 'prayer'
              ? 'lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3'
              : 'lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3'
          }
        >
          {draft.mode === 'prayer' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                {copy.methodLabel}
              </label>
              <select
                value={draft.method}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    method: e.target.value as PrayerCalculationMethod,
                  }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="kemenag">Kemenag RI (20° / 18°)</option>
                <option value="mwl">MWL (18° / 17°)</option>
                <option value="umm_alqura">Umm al-Qura (18.5°)</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              {copy.timezoneLabel}
            </label>
            <select
              value={draft.timezoneOffsetHours}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, timezoneOffsetHours: Number(e.target.value) }))
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              <option value={7}>WIB (UTC+7)</option>
              <option value={8}>WITA (UTC+8)</option>
              <option value={9}>WIT (UTC+9)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              {copy.guardInputLabel}
            </label>
            <input
              type="number"
              min={70}
              max={100}
              value={draft.skipIfHumidityAbovePct}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  skipIfHumidityAbovePct: Math.max(
                    70,
                    Math.min(100, Number(e.target.value) || 90),
                  ),
                }))
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Mode Body */}
      {draft.mode === 'prayer' ? (
        <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800/80 pt-3">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-medium">{copy.colPrayer}</th>
                <th className="py-2 px-3 font-medium">{copy.colBaseTime}</th>
                <th className="py-2 px-3 font-medium">{copy.colOffset}</th>
                <th className="py-2 px-3 font-medium">{copy.colTriggerTime}</th>
                <th className="py-2 px-3 font-medium">{copy.colDuration}</th>
                <th className="py-2 pl-3 text-right font-medium">{copy.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
              {timeline.slots.map((slot) => {
                if (!slot.prayer) return null;
                const prayerKey = slot.prayer;
                const cfg = draft.prayerSlots.find((p) => p.prayer === prayerKey);
                if (!cfg) return null;

                const statusText =
                  slot.state === 'next'
                    ? copy.stateNext
                    : slot.state === 'upcoming'
                      ? copy.stateUpcoming
                      : slot.state === 'past'
                        ? copy.statePast
                        : copy.stateDisabled;
                const statusClass =
                  slot.state === 'next'
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : slot.state === 'upcoming'
                      ? 'text-slate-700 dark:text-slate-300'
                      : 'text-slate-400 dark:text-slate-500';

                return (
                  <tr
                    key={slot.id}
                    className={
                      slot.state === 'next'
                        ? 'bg-emerald-500/6'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                    }
                  >
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={cfg.enabled}
                        onClick={() => updatePrayerSlot(prayerKey, { enabled: !cfg.enabled })}
                        className="inline-flex items-center gap-2.5 text-left"
                      >
                        <span
                          className={`w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                            cfg.enabled
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1116]'
                          }`}
                        >
                          {cfg.enabled && <Check className="w-3 h-3" />}
                        </span>
                        <span
                          className={
                            cfg.enabled
                              ? 'font-semibold text-slate-900 dark:text-slate-100'
                              : 'text-slate-400 dark:text-slate-500'
                          }
                        >
                          {slot.label.split(' (')[0]}
                        </span>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {slot.baseTime} {tzTag}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <input
                        type="number"
                        min={-60}
                        max={90}
                        disabled={!cfg.enabled}
                        value={cfg.offsetMinutes}
                        onChange={(e) =>
                          updatePrayerSlot(prayerKey, {
                            offsetMinutes: Math.max(-60, Math.min(90, Number(e.target.value) || 0)),
                          })
                        }
                        aria-label={`${slot.label} offset`}
                        className="w-20 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-45 focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold whitespace-nowrap">
                      <span
                        className={
                          cfg.enabled
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400 dark:text-slate-600'
                        }
                      >
                        {slot.triggerTime} {tzTag}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <input
                        type="number"
                        min={15}
                        max={600}
                        step={15}
                        disabled={!cfg.enabled}
                        value={cfg.durationSeconds}
                        onChange={(e) =>
                          updatePrayerSlot(prayerKey, {
                            durationSeconds: Math.max(
                              15,
                              Math.min(600, Number(e.target.value) || 60),
                            ),
                          })
                        }
                        aria-label={`${slot.label} duration`}
                        className="w-20 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-45 focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <span className={`text-[11px] ${statusClass}`}>{statusText}</span>
                        <button
                          type="button"
                          onClick={() => onTriggerNow(slot.label, cfg.durationSeconds, 'manual_test')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          <span>{copy.runSlotBtn}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4 border-t border-slate-200 dark:border-slate-800/80 pt-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                {copy.intervalHoursLabel}
              </label>
              <select
                value={draft.intervalHours}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, intervalHours: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {INTERVAL_PRESETS.map((h) => (
                  <option key={h} value={h}>
                    {h} {copy.hoursUnit}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                {copy.intervalStartLabel}
              </label>
              <input
                type="time"
                value={draft.intervalStartTime}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, intervalStartTime: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                {copy.intervalEndLabel}
              </label>
              <input
                type="time"
                value={draft.intervalEndTime}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, intervalEndTime: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                {copy.intervalDurationLabel}
              </label>
              <input
                type="number"
                min={15}
                max={600}
                step={15}
                value={draft.intervalDurationSeconds}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    intervalDurationSeconds: Math.max(
                      15,
                      Math.min(600, Number(e.target.value) || 120),
                    ),
                  }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {copy.generatedTimelineLabel} ({timeline.slots.length} {copy.cyclesUnit})
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {timeline.slots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => onTriggerNow(slot.label, slot.durationSeconds, 'manual_test')}
                  className={`text-left rounded-lg border px-3 py-2 transition-colors ${
                    slot.state === 'next'
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1116] hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {slot.triggerTime}
                    </span>
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                  </div>
                  <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDurationCompact(slot.durationSeconds, lang)}
                  </p>
                  <p
                    className={`mt-1 text-[10px] font-medium ${
                      slot.state === 'next'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {slot.state === 'next'
                      ? copy.stateNext
                      : slot.state === 'past'
                        ? copy.statePast
                        : copy.stateUpcoming}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{copy.saveBtn}</span>
          </button>

          {activeCycle ? (
            <button
              type="button"
              onClick={onStopActiveCycle}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{copy.stopBtn}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onTriggerNow(copy.manualTestLabel, defaultTestDuration, 'manual_test')
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 text-emerald-500" />
              <span>{copy.testNowBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.resetBtn}</span>
          </button>
        </div>

        {savedToast ? (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.savedFeedback}</span>
          </span>
        ) : isDirty ? (
          <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
            {copy.unsavedHint}
          </span>
        ) : null}
      </div>

      {/* Compact Recent Runs Log */}
      {runLogs.length > 0 && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {copy.logsTitle}
            </p>
            <button
              type="button"
              onClick={onClearLogs}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              {copy.clearLogsBtn}
            </button>
          </div>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
            {runLogs.slice(0, 5).map((log) => (
              <li
                key={log.id}
                className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
              >
                <div className="min-w-0">
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 mr-2">
                    {new Date(log.triggeredAt).toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {log.slotLabel}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400"> · {log.detail}</span>
                </div>
                <span
                  className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    log.status === 'skipped_humidity'
                      ? 'text-amber-600 dark:text-amber-400'
                      : log.status === 'executed'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {log.status === 'skipped_humidity'
                    ? copy.logStatusSkipped
                    : log.status === 'executed'
                      ? copy.logStatusExecuted
                      : copy.logStatusCompleted}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
};
