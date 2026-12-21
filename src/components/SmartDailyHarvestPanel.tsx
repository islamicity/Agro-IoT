import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  computeHarvestMetrics,
  findMatchingFreshSku,
  formatIsoToShortDate,
  parseHarvestNoteLocal,
} from '../lib/smartHarvest';
import type {
  DailyHarvestLogEntry,
  DailyHarvestSession,
  DailyRevenuePoint,
  HistoricalCycleRecord,
  KumbungNode,
  Language,
  ParsedHarvestDraft,
  WarehouseItem,
} from '../types/platform';

export interface SmartDailyHarvestSubmitPayload {
  dateIso: string;
  session: DailyHarvestSession;
  kumbungId: string;
  inventoryItemId?: string;
  grossKg: number;
  gradeAKg: number;
  gradeBKg: number;
  rejectKg: number;
  unitPriceIdr: number;
  gradeBFactor: number;
  avgTempC: number;
  humidityPct: number;
  baglogCount?: number;
  operatorName: string;
  notes?: string;
  syncInventory: boolean;
  syncLedger: boolean;
  syncBlockchain: boolean;
}

interface SmartDailyHarvestPanelProps {
  lang: Language;
  kumbungs: KumbungNode[];
  inventory: WarehouseItem[];
  dailyRevenue: DailyRevenuePoint[];
  harvestHistory: HistoricalCycleRecord[];
  harvestLogs: DailyHarvestLogEntry[];
  operatorDefault: string;
  onSubmitHarvest: (payload: SmartDailyHarvestSubmitPayload) => Promise<{
    ok: boolean;
    message?: string;
    queuedOffline?: boolean;
  }>;
  onDeleteHarvestLog: (id: string) => Promise<void>;
}

const SESSION_LABELS: Record<Language, Record<DailyHarvestSession, string>> = {
  id: { subuh: 'Subuh', pagi: 'Pagi', siang: 'Siang', sore: 'Sore' },
  en: { subuh: 'Dawn', pagi: 'Morning', siang: 'Midday', sore: 'Afternoon' },
  ar: { subuh: 'الفجر', pagi: 'صباحاً', siang: 'ظهراً', sore: 'عصراً' },
};

const QUICK_EXAMPLES: Record<Language, string[]> = {
  id: [
    'Al-Falah 01 pagi panen 48,5 kg, grade A 41, B 5,5, afkir 2, harga 24rb, 160 baglog',
    'Shiitake sore total 32 kg, afkir 1,5 kg, harga 70rb, 100 baglog',
    'Amanah 04 subuh panen 56 kg, suhu 29,6 C, grade A 48, B 6, sortir 2',
  ],
  en: [
    'Al-Falah 01 morning harvest 48.5 kg, grade A 41, B 5.5, reject 2, price 24k, 160 baglog',
    'Shiitake afternoon total 32 kg, reject 1.5 kg, price 70k, 100 baglog',
    'Amanah 04 dawn harvest 56 kg, temp 29.6 C, grade A 48, B 6, reject 2',
  ],
  ar: [
    'Al-Falah 01 pagi panen 48.5 kg, grade A 41, B 5.5, reject 2, price 24k, 160 baglog',
    'Shiitake sore total 32 kg, reject 1.5 kg, price 70k, 100 baglog',
  ],
};

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    smartBarLabel: string;
    smartBarPlaceholder: string;
    applyQuickBtn: string;
    parseAiBtn: string;
    examplesLabel: string;
    chamberLabel: string;
    skuLinkedLabel: string;
    dateLabel: string;
    sessionLabel: string;
    grossTargetLabel: string;
    autoDistributeBtn: string;
    useEstBtn: string;
    gradeALabel: string;
    gradeBLabel: string;
    rejectLabel: string;
    unitPriceLabel: string;
    gradeBFactorLabel: string;
    avgTempLabel: string;
    baglogLabel: string;
    operatorLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    syncTitle: string;
    syncInv: string;
    syncLedger: string;
    syncChain: string;
    liveSummaryTitle: string;
    totalValueLabel: string;
    netWeightLabel: string;
    farmerShareLabel: string;
    coopMarginLabel: string;
    qualityScoreLabel: string;
    bioEffLabel: string;
    shrinkRateLabel: string;
    readinessHint: string;
    warnRejectHigh: string;
    warnLowReadiness: string;
    warnSpikeYield: string;
    warnOk: string;
    submitBtn: string;
    submittingBtn: string;
    resetBtn: string;
    recentTitle: string;
    allChambers: string;
    colTime: string;
    colChamber: string;
    colBreakdown: string;
    colValue: string;
    colScore: string;
    colSync: string;
    emptyLogs: string;
    deleteAria: string;
    parsedLocalMsg: string;
    parsedAiMsg: string;
    parsedFailMsg: string;
    savedMsg: string;
    savedOfflineMsg: string;
    weightRequiredMsg: string;
    liveSyncNote: string;
  }
> = {
  id: {
    title: 'Input Cerdas Panen Harian',
    subtitle:
      'Catat panen dengan hitung otomatis grade, skor kualitas, efisiensi biologis, bagi hasil 80/20, serta sinkronisasi langsung ke grafik tren, stok gudang, buku besar, dan jejak blockchain.',
    smartBarLabel: 'Isi Cepat Bahasa Natural (Cerdas / AI)',
    smartBarPlaceholder:
      'Contoh: Al-Falah 01 pagi panen 48,5 kg, grade A 41, B 5,5, afkir 2, harga 24rb, 160 baglog',
    applyQuickBtn: 'Isi Otomatis',
    parseAiBtn: 'Urai AI',
    examplesLabel: 'Coba contoh:',
    chamberLabel: 'Kumbung Asal (Otomatis isi suhu & SKU)',
    skuLinkedLabel: 'SKU Terhubung',
    dateLabel: 'Tanggal Panen',
    sessionLabel: 'Sesi Panen',
    grossTargetLabel: 'Berat Kotor Cepat (kg)',
    autoDistributeBtn: 'Bagi Grade Otomatis',
    useEstBtn: 'Pakai Est. Kumbung',
    gradeALabel: 'Grade A / Super (kg)',
    gradeBLabel: 'Grade B / Standar (kg)',
    rejectLabel: 'Sortir / Afkir (kg)',
    unitPriceLabel: 'Harga Grade A (Rp/kg)',
    gradeBFactorLabel: 'Rasio Harga Grade B (%)',
    avgTempLabel: 'Suhu Rata-Rata (°C)',
    baglogLabel: 'Jumlah Baglog Panen',
    operatorLabel: 'Nama Operator / Petani',
    notesLabel: 'Catatan Mutu Panen (Opsional)',
    notesPlaceholder: 'Kondisi tudung, kelembapan media, atau tujuan pengiriman...',
    syncTitle: 'Sinkronisasi Otomatis Saat Simpan',
    syncInv: 'Tambah Stok Gudang',
    syncLedger: 'Catat Buku Besar 80/20',
    syncChain: 'Cetak Blok Blockchain',
    liveSummaryTitle: 'Ringkasan Hitung Cerdas',
    totalValueLabel: 'Estimasi Nilai Panen',
    netWeightLabel: 'Berat Bersih Jual',
    farmerShareLabel: 'Bagi Hasil Petani (80%)',
    coopMarginLabel: 'Margin Koperasi (20%)',
    qualityScoreLabel: 'Skor Kualitas',
    bioEffLabel: 'Efisiensi Biologis',
    shrinkRateLabel: 'Rasio Afkir / Susut',
    readinessHint: 'Kesiapan kumbung saat ini',
    warnRejectHigh: 'Rasio afkir di atas 10% — periksa sanitasi, sirkulasi CO₂, atau kelembapan kumbung.',
    warnLowReadiness: 'Kesiapan panen kumbung masih rendah (<55%) — pertimbangkan menunda petik agar bobot maksimal.',
    warnSpikeYield: 'Bobot jauh di atas rata-rata siklus kumbung ini — pastikan timbangan sudah dikalibrasi.',
    warnOk: 'Data panen valid dan siap disinkronkan ke seluruh modul koperasi.',
    submitBtn: 'Simpan & Sinkronkan Panen',
    submittingBtn: 'Menyimpan & Menyinkronkan...',
    resetBtn: 'Reset Form',
    recentTitle: 'Riwayat Input Panen Harian',
    allChambers: 'Semua Kumbung',
    colTime: 'Tanggal & Sesi',
    colChamber: 'Kumbung & SKU',
    colBreakdown: 'Bersih / Grade / Afkir',
    colValue: 'Nilai & Bagi Hasil',
    colScore: 'Skor',
    colSync: 'Sinkronisasi',
    emptyLogs: 'Belum ada input panen harian pada filter ini.',
    deleteAria: 'Hapus entri panen',
    parsedLocalMsg: 'Formulir terisi otomatis secara lokal',
    parsedAiMsg: 'Formulir berhasil diurai otomatis dengan AI',
    parsedFailMsg: 'Catatan belum memuat angka panen. Gunakan format seperti "Al-Falah 01 panen 45 kg".',
    savedMsg: 'Panen harian tersimpan dan langsung terhubung ke grafik Overview, stok, buku besar & blockchain.',
    savedOfflineMsg: 'Mode offline: entri panen masuk antrean sinkronisasi lokal.',
    weightRequiredMsg: 'Masukkan berat panen lebih dari 0 kg terlebih dahulu.',
    liveSyncNote: 'Otomatis ikut suhu sensor langsung',
  },
  en: {
    title: 'Smart Daily Harvest Input',
    subtitle:
      'Log harvests with instant grade splits, quality scoring, biological efficiency, 80/20 profit sharing, and one-click sync to charts, stock, ledger, and blockchain.',
    smartBarLabel: 'Natural Language Quick-Fill (Smart / AI)',
    smartBarPlaceholder:
      'e.g. Al-Falah 01 morning harvest 48.5 kg, grade A 41, B 5.5, reject 2, price 24k, 160 baglog',
    applyQuickBtn: 'Auto-Fill',
    parseAiBtn: 'AI Parse',
    examplesLabel: 'Try example:',
    chamberLabel: 'Source Chamber (Auto-fills temp & SKU)',
    skuLinkedLabel: 'Linked SKU',
    dateLabel: 'Harvest Date',
    sessionLabel: 'Session',
    grossTargetLabel: 'Quick Gross Weight (kg)',
    autoDistributeBtn: 'Auto-Split Grades',
    useEstBtn: 'Use Chamber Est.',
    gradeALabel: 'Grade A / Prime (kg)',
    gradeBLabel: 'Grade B / Standard (kg)',
    rejectLabel: 'Reject / Trim (kg)',
    unitPriceLabel: 'Grade A Price (IDR/kg)',
    gradeBFactorLabel: 'Grade B Price Ratio (%)',
    avgTempLabel: 'Avg Temperature (°C)',
    baglogLabel: 'Baglogs Harvested',
    operatorLabel: 'Operator / Grower',
    notesLabel: 'Quality Notes (Optional)',
    notesPlaceholder: 'Cap condition, substrate moisture, or dispatch plan...',
    syncTitle: 'Auto-Sync on Save',
    syncInv: 'Add Warehouse Stock',
    syncLedger: 'Post 80/20 Ledger',
    syncChain: 'Mint Blockchain Block',
    liveSummaryTitle: 'Smart Live Calculation',
    totalValueLabel: 'Estimated Harvest Value',
    netWeightLabel: 'Net Sellable Weight',
    farmerShareLabel: 'Farmer Share (80%)',
    coopMarginLabel: 'Coop Margin (20%)',
    qualityScoreLabel: 'Quality Score',
    bioEffLabel: 'Biological Efficiency',
    shrinkRateLabel: 'Reject / Shrink Rate',
    readinessHint: 'Current chamber readiness',
    warnRejectHigh: 'Reject rate exceeds 10% — inspect sanitation, CO₂ airflow, or misting schedule.',
    warnLowReadiness: 'Chamber readiness is low (<55%) — consider delaying harvest for better weight.',
    warnSpikeYield: 'Weight is significantly above this chamber average — double-check scale calibration.',
    warnOk: 'Harvest record looks healthy and ready to sync across modules.',
    submitBtn: 'Save & Sync Harvest',
    submittingBtn: 'Saving & Syncing...',
    resetBtn: 'Reset Form',
    recentTitle: 'Recent Daily Harvest Logs',
    allChambers: 'All Chambers',
    colTime: 'Date & Session',
    colChamber: 'Chamber & SKU',
    colBreakdown: 'Net / Grades / Reject',
    colValue: 'Value & Share',
    colScore: 'Score',
    colSync: 'Synced',
    emptyLogs: 'No daily harvest entries match this filter.',
    deleteAria: 'Delete harvest entry',
    parsedLocalMsg: 'Form auto-filled using smart local parser',
    parsedAiMsg: 'Form structured automatically via AI',
    parsedFailMsg: 'No harvest quantities detected. Try "Al-Falah 01 harvest 45 kg".',
    savedMsg: 'Daily harvest saved and synced across Overview chart, inventory, ledger & blockchain.',
    savedOfflineMsg: 'Offline mode: harvest entry queued for automatic sync.',
    weightRequiredMsg: 'Enter a harvest weight greater than 0 kg first.',
    liveSyncNote: 'Synced to live chamber sensor',
  },
  ar: {
    title: 'الإدخال الذكي للحصاد اليومي',
    subtitle:
      'سجّل الحصاد مع حساب تلقائي للتصنيف وجودة المحصول وتوزيع الأرباح 80/20 والمزامنة الفورية مع الرسوم البيانية والمخزون والدفتر المالي.',
    smartBarLabel: 'إدخال سريع باللغة الطبيعية (ذكي / AI)',
    smartBarPlaceholder:
      'مثال: Al-Falah 01 morning harvest 48.5 kg, grade A 41, B 5.5, reject 2, price 24k',
    applyQuickBtn: 'تعبئة تلقائية',
    parseAiBtn: 'تحليل AI',
    examplesLabel: 'جرّب مثالاً:',
    chamberLabel: 'بيت الاستزراع (يملأ الحرارة والمنتج تلقائياً)',
    skuLinkedLabel: 'رمز المنتج المرتبط',
    dateLabel: 'تاريخ الحصاد',
    sessionLabel: 'الفترة',
    grossTargetLabel: 'الوزن الإجمالي السريع (كجم)',
    autoDistributeBtn: 'توزيع تلقائي',
    useEstBtn: 'استخدام التقدير',
    gradeALabel: 'درجة A ممتاز (كجم)',
    gradeBLabel: 'درجة B قياسي (كجم)',
    rejectLabel: 'مرفوض / فرز (كجم)',
    unitPriceLabel: 'سعر الدرجة A (IDR/كجم)',
    gradeBFactorLabel: 'نسبة سعر الدرجة B (%)',
    avgTempLabel: 'متوسط الحرارة (°م)',
    baglogLabel: 'عدد أكياس الزراعة',
    operatorLabel: 'اسم المشغّل / المزارع',
    notesLabel: 'ملاحظات الجودة (اختياري)',
    notesPlaceholder: 'حالة الثمار، رطوبة الوسط أو خطة التوزيع...',
    syncTitle: 'المزامنة التلقائية عند الحفظ',
    syncInv: 'إضافة للمخزون',
    syncLedger: 'قيد دفتر الأستاذ 80/20',
    syncChain: 'توثيق بلوكشين',
    liveSummaryTitle: 'ملخص الحساب الذكي المباشر',
    totalValueLabel: 'القيمة التقديرية للحصاد',
    netWeightLabel: 'الوزن الصافي للبيع',
    farmerShareLabel: 'حصة المزارع (80%)',
    coopMarginLabel: 'هامش التعاونية (20%)',
    qualityScoreLabel: 'تقييم الجودة',
    bioEffLabel: 'الكفاءة البيولوجية',
    shrinkRateLabel: 'نسبة الفرز',
    readinessHint: 'جاهزية الغرفة الحالية',
    warnRejectHigh: 'نسبة الفرز تتجاوز 10% — يرجى فحص النظافة والتهوية والرطوبة.',
    warnLowReadiness: 'جاهزية الحصاد منخفضة (<55%) — يُفضّل تأجيل القطف قليلاً.',
    warnSpikeYield: 'الوزن أعلى بكثير من متوسط الغرفة — تحقّق من دقة الميزان.',
    warnOk: 'بيانات الحصاد سليمة وجاهزة للمزامنة.',
    submitBtn: 'حفظ ومزامنة الحصاد',
    submittingBtn: 'جارٍ الحفظ والمزامنة...',
    resetBtn: 'إعادة ضبط',
    recentTitle: 'سجل الحصاد اليومي الأخير',
    allChambers: 'كل الغرف',
    colTime: 'التاريخ والفترة',
    colChamber: 'الغرفة والرمز',
    colBreakdown: 'الصافي / التصنيف / الفرز',
    colValue: 'القيمة والحصة',
    colScore: 'التقييم',
    colSync: 'المزامنة',
    emptyLogs: 'لا توجد سجلات حصاد مطابقة.',
    deleteAria: 'حذف سجل الحصاد',
    parsedLocalMsg: 'تمت تعبئة النموذج محلياً بنجاح',
    parsedAiMsg: 'تم تحليل الملاحظة تلقائياً عبر الذكاء الاصطناعي',
    parsedFailMsg: 'لم يتم العثور على أوزان حصاد في النص.',
    savedMsg: 'تم حفظ الحصاد اليومي ومزامنته مع كافة الوحدات.',
    savedOfflineMsg: 'وضع عدم الاتصال: أُضيف السجل إلى قائمة الانتظار.',
    weightRequiredMsg: 'أدخل وزن حصاد أكبر من 0 كجم أولاً.',
    liveSyncNote: 'مرتبط بحساس الحرارة المباشر',
  },
};

export const SmartDailyHarvestPanel: React.FC<SmartDailyHarvestPanelProps> = ({
  lang,
  kumbungs,
  inventory,
  dailyRevenue,
  harvestHistory,
  harvestLogs,
  operatorDefault,
  onSubmitHarvest,
  onDeleteHarvestLog,
}) => {
  const copy = COPY[lang] ?? COPY.id;
  const sessionMap = SESSION_LABELS[lang] ?? SESSION_LABELS.id;
  const examples = QUICK_EXAMPLES[lang] ?? QUICK_EXAMPLES.id;

  const defaultChamber = kumbungs[0];
  const defaultSku = findMatchingFreshSku(defaultChamber, inventory);
  const todayIso = '2026-12-01';

  const [quickText, setQuickText] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  const [kumbungId, setKumbungId] = useState<string>(defaultChamber?.id ?? '');
  const [dateIso, setDateIso] = useState<string>(todayIso);
  const [session, setSession] = useState<DailyHarvestSession>('pagi');
  const [grossDraft, setGrossDraft] = useState<string>('48');
  const [gradeAKg, setGradeAKg] = useState<string>('40.8');
  const [gradeBKg, setGradeBKg] = useState<string>('5.3');
  const [rejectKg, setRejectKg] = useState<string>('1.9');
  const [unitPriceIdr, setUnitPriceIdr] = useState<string>(String(defaultSku?.unitPriceIdr ?? 22000));
  const [gradeBFactorPct, setGradeBFactorPct] = useState<number>(80);
  const [avgTempC, setAvgTempC] = useState<string>(
    defaultChamber ? defaultChamber.temperature.toFixed(1) : '24.5',
  );
  const [baglogCount, setBaglogCount] = useState<string>('150');
  const [operatorName, setOperatorName] = useState<string>(operatorDefault || 'Tim Panen Kaffah');
  const [notes, setNotes] = useState<string>('');
  const [syncInventory, setSyncInventory] = useState(true);
  const [syncLedger, setSyncLedger] = useState(true);
  const [syncBlockchain, setSyncBlockchain] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);
  const [logFilterChamber, setLogFilterChamber] = useState<string>('ALL');

  const selectedChamber = useMemo(
    () => kumbungs.find((k) => k.id === kumbungId) ?? kumbungs[0],
    [kumbungs, kumbungId],
  );
  const matchedSku = useMemo(
    () => findMatchingFreshSku(selectedChamber, inventory),
    [selectedChamber, inventory],
  );

  // Ensure a valid kumbungId once bootstrap arrives
  useEffect(() => {
    if (!kumbungId && kumbungs.length > 0) {
      const first = kumbungs[0];
      const sku = findMatchingFreshSku(first, inventory);
      setKumbungId(first.id);
      setAvgTempC(first.temperature.toFixed(1));
      if (sku) setUnitPriceIdr(String(sku.unitPriceIdr));
    }
  }, [kumbungs, inventory, kumbungId]);

  const handleChamberChange = (nextId: string) => {
    setKumbungId(nextId);
    const node = kumbungs.find((k) => k.id === nextId);
    if (!node) return;
    setAvgTempC(node.temperature.toFixed(1));
    const sku = findMatchingFreshSku(node, inventory);
    if (sku) setUnitPriceIdr(String(sku.unitPriceIdr));
  };

  const applyGrossSplit = (total: number) => {
    const safe = Math.max(0, Number(total.toFixed(2)));
    const a = Number((safe * 0.85).toFixed(1));
    const b = Number((safe * 0.11).toFixed(1));
    const r = Math.max(0, Number((safe - a - b).toFixed(1)));
    setGrossDraft(String(safe));
    setGradeAKg(String(a));
    setGradeBKg(String(b));
    setRejectKg(String(r));
  };

  const handleBumpGross = (delta: number) => {
    const current = Number(grossDraft) || 0;
    applyGrossSplit(current + delta);
  };

  const applyDraft = (draft: ParsedHarvestDraft, source: 'local' | 'ai') => {
    let applied = 0;
    if (draft.kumbungId && kumbungs.some((k) => k.id === draft.kumbungId)) {
      handleChamberChange(draft.kumbungId);
      applied += 1;
    }
    if (draft.dateIso && /^\d{4}-\d{2}-\d{2}$/.test(draft.dateIso)) {
      setDateIso(draft.dateIso);
      applied += 1;
    }
    if (draft.session && ['subuh', 'pagi', 'siang', 'sore'].includes(draft.session)) {
      setSession(draft.session);
      applied += 1;
    }
    if (typeof draft.gradeAKg === 'number' && draft.gradeAKg >= 0) {
      setGradeAKg(String(draft.gradeAKg));
      applied += 1;
    }
    if (typeof draft.gradeBKg === 'number' && draft.gradeBKg >= 0) {
      setGradeBKg(String(draft.gradeBKg));
      applied += 1;
    }
    if (typeof draft.rejectKg === 'number' && draft.rejectKg >= 0) {
      setRejectKg(String(draft.rejectKg));
      applied += 1;
    }
    if (typeof draft.grossKg === 'number' && draft.grossKg > 0) {
      setGrossDraft(String(draft.grossKg));
      if (draft.gradeAKg === undefined && draft.gradeBKg === undefined && draft.rejectKg === undefined) {
        applyGrossSplit(draft.grossKg);
      }
      applied += 1;
    }
    if (typeof draft.unitPriceIdr === 'number' && draft.unitPriceIdr >= 1000) {
      setUnitPriceIdr(String(Math.round(draft.unitPriceIdr)));
      applied += 1;
    }
    if (typeof draft.avgTempC === 'number' && draft.avgTempC >= 10 && draft.avgTempC <= 45) {
      setAvgTempC(draft.avgTempC.toFixed(1));
      applied += 1;
    }
    if (typeof draft.baglogCount === 'number' && draft.baglogCount > 0) {
      setBaglogCount(String(Math.round(draft.baglogCount)));
      applied += 1;
    }
    if (draft.notes) {
      setNotes(draft.notes);
    }

    if (applied === 0) {
      setQuickFeedback({ type: 'warn', text: copy.parsedFailMsg });
    } else {
      setQuickFeedback({
        type: 'ok',
        text: `${source === 'ai' ? copy.parsedAiMsg : copy.parsedLocalMsg} (${applied} field).`,
      });
    }
  };

  const handleLocalQuickFill = () => {
    if (!quickText.trim()) return;
    const draft = parseHarvestNoteLocal(quickText, kumbungs);
    applyDraft(draft, 'local');
  };

  const handleAiParse = async () => {
    if (!quickText.trim()) return;
    setAiParsing(true);
    setQuickFeedback(null);
    try {
      const res = await fetch('/api/ai/parse-harvest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: quickText, defaultDateIso: dateIso }),
      });
      if (!res.ok) {
        const localFallback = parseHarvestNoteLocal(quickText, kumbungs);
        applyDraft(localFallback, 'local');
        return;
      }
      const data = (await res.json()) as { draft?: ParsedHarvestDraft };
      if (data.draft) {
        applyDraft(data.draft, 'ai');
      } else {
        applyDraft(parseHarvestNoteLocal(quickText, kumbungs), 'local');
      }
    } catch {
      applyDraft(parseHarvestNoteLocal(quickText, kumbungs), 'local');
    } finally {
      setAiParsing(false);
    }
  };

  const metrics = useMemo(
    () =>
      computeHarvestMetrics({
        gradeAKg: Number(gradeAKg) || 0,
        gradeBKg: Number(gradeBKg) || 0,
        rejectKg: Number(rejectKg) || 0,
        unitPriceIdr: Number(unitPriceIdr) || 0,
        gradeBFactor: gradeBFactorPct / 100,
        baglogCount: Number(baglogCount) || undefined,
      }),
    [gradeAKg, gradeBKg, rejectKg, unitPriceIdr, gradeBFactorPct, baglogCount],
  );

  // Smart anomaly checks
  const anomalyWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (metrics.grossKg <= 0) return warnings;

    if (metrics.rejectPct > 10) {
      warnings.push(copy.warnRejectHigh);
    }
    if (selectedChamber && selectedChamber.harvestReadinessPct < 55) {
      warnings.push(copy.warnLowReadiness);
    }
    const chamberCycles = selectedChamber
      ? harvestHistory.filter((h) => h.kumbungId === selectedChamber.id)
      : [];
    const avgDailyBaseline =
      chamberCycles.length > 0
        ? chamberCycles.reduce((s, c) => s + c.yieldKg, 0) / chamberCycles.length
        : dailyRevenue.length > 0
          ? dailyRevenue.reduce((s, d) => s + d.harvestKg, 0) / dailyRevenue.length / Math.max(kumbungs.length, 1)
          : 0;
    if (avgDailyBaseline > 0 && metrics.grossKg > avgDailyBaseline * 1.45) {
      warnings.push(copy.warnSpikeYield);
    }
    return warnings;
  }, [metrics, selectedChamber, harvestHistory, dailyRevenue, kumbungs.length, copy]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChamber || metrics.grossKg <= 0) {
      setSubmitBanner({ type: 'warn', text: copy.weightRequiredMsg });
      return;
    }

    setSubmitting(true);
    setSubmitBanner(null);
    try {
      const result = await onSubmitHarvest({
        dateIso,
        session,
        kumbungId: selectedChamber.id,
        inventoryItemId: matchedSku?.id,
        grossKg: metrics.grossKg,
        gradeAKg: Number(gradeAKg) || 0,
        gradeBKg: Number(gradeBKg) || 0,
        rejectKg: Number(rejectKg) || 0,
        unitPriceIdr: Number(unitPriceIdr) || matchedSku?.unitPriceIdr || 25000,
        gradeBFactor: gradeBFactorPct / 100,
        avgTempC: Number(avgTempC) || selectedChamber.temperature,
        humidityPct: selectedChamber.humidity,
        baglogCount: Number(baglogCount) > 0 ? Math.round(Number(baglogCount)) : undefined,
        operatorName: operatorName.trim() || 'Tim Panen Kaffah',
        notes: notes.trim() || undefined,
        syncInventory,
        syncLedger,
        syncBlockchain,
      });

      if (result.ok) {
        setSubmitBanner({
          type: 'ok',
          text: result.queuedOffline ? copy.savedOfflineMsg : result.message || copy.savedMsg,
        });
        setNotes('');
        setQuickText('');
        window.setTimeout(() => setSubmitBanner(null), 6000);
      } else {
        setSubmitBanner({
          type: 'warn',
          text: result.message || copy.weightRequiredMsg,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    const first = kumbungs[0];
    const sku = findMatchingFreshSku(first, inventory);
    setQuickText('');
    setQuickFeedback(null);
    setSubmitBanner(null);
    if (first) {
      setKumbungId(first.id);
      setAvgTempC(first.temperature.toFixed(1));
    }
    if (sku) setUnitPriceIdr(String(sku.unitPriceIdr));
    setDateIso(todayIso);
    setSession('pagi');
    applyGrossSplit(48);
    setBaglogCount('150');
    setNotes('');
  };

  const filteredLogs = useMemo(() => {
    if (logFilterChamber === 'ALL') return harvestLogs;
    return harvestLogs.filter((l) => l.kumbungId === logFilterChamber);
  }, [harvestLogs, logFilterChamber]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-emerald-500 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          <span>
            {formatIsoToShortDate(dateIso)} · {sessionMap[session]}
          </span>
        </div>
      </div>

      {/* Natural Language Quick-Fill Bar */}
      <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2.5">
        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
          <Wand2 className="w-3.5 h-3.5 shrink-0" />
          <span>{copy.smartBarLabel}</span>
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleLocalQuickFill();
              }
            }}
            placeholder={copy.smartBarPlaceholder}
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLocalQuickFill}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#16202A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>{copy.applyQuickBtn}</span>
            </button>
            <button
              type="button"
              disabled={aiParsing || !quickText.trim()}
              onClick={() => void handleAiParse()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
            >
              {aiParsing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{copy.parseAiBtn}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">{copy.examplesLabel}</span>
          {examples.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setQuickText(sample);
                applyDraft(parseHarvestNoteLocal(sample, kumbungs), 'local');
              }}
              className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-500/40 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors truncate max-w-[300px]"
            >
              {sample}
            </button>
          ))}
        </div>

        {quickFeedback && (
          <p
            role="status"
            className={`text-[11px] font-medium ${
              quickFeedback.type === 'ok'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {quickFeedback.text}
          </p>
        )}
      </div>

      {/* Main Two-Column Smart Form & Live Calculated Summary */}
      <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Form Inputs */}
        <div className="xl:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.chamberLabel}
              </label>
              <select
                value={selectedChamber?.id ?? ''}
                onChange={(e) => handleChamberChange(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {kumbungs.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.name} · {node.species.split(' (')[0]}
                  </option>
                ))}
              </select>
              {matchedSku && (
                <p className="mt-1 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {copy.skuLinkedLabel}: {matchedSku.sku} · {matchedSku.stockKg} kg stok
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.dateLabel}
              </label>
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.sessionLabel}
              </label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value as DailyHarvestSession)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {(['subuh', 'pagi', 'siang', 'sore'] as DailyHarvestSession[]).map((s) => (
                  <option key={s} value={s}>
                    {sessionMap[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Gross Weight Bar */}
          <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3.5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                {copy.grossTargetLabel}
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={grossDraft}
                onChange={(e) => setGrossDraft(e.target.value)}
                className="w-24 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111921] px-2.5 py-1 text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[5, 10, 25].map((bump) => (
                <button
                  key={bump}
                  type="button"
                  onClick={() => handleBumpGross(bump)}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111921] text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200 hover:border-emerald-500/40 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-2.5 h-2.5" />
                  {bump} kg
                </button>
              ))}
              {selectedChamber && (
                <button
                  type="button"
                  onClick={() => applyGrossSplit(Number((selectedChamber.estimatedYieldKg * 0.35).toFixed(1)))}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111921] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500/40 whitespace-nowrap shrink-0"
                >
                  {copy.useEstBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => applyGrossSplit(Number(grossDraft) || 0)}
                className="px-2.5 py-1 rounded-md bg-emerald-600/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold hover:bg-emerald-600/20 whitespace-nowrap shrink-0"
              >
                {copy.autoDistributeBtn}
              </button>
            </div>
          </div>

          {/* Grade Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mb-1">
                {copy.gradeALabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={gradeAKg}
                onChange={(e) => setGradeAKg(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-sky-700 dark:text-sky-400 mb-1">
                {copy.gradeBLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={gradeBKg}
                onChange={(e) => setGradeBKg(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-amber-700 dark:text-amber-400 mb-1">
                {copy.rejectLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={rejectKg}
                onChange={(e) => setRejectKg(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Pricing, Temperature & Baglogs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.unitPriceLabel}
              </label>
              <input
                type="number"
                step="500"
                min="1000"
                value={unitPriceIdr}
                onChange={(e) => setUnitPriceIdr(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.gradeBFactorLabel}
              </label>
              <input
                type="number"
                min={40}
                max={100}
                step={5}
                value={gradeBFactorPct}
                onChange={(e) =>
                  setGradeBFactorPct(Math.max(40, Math.min(100, Number(e.target.value) || 80)))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.avgTempLabel}
              </label>
              <input
                type="number"
                step="0.1"
                min="10"
                max="45"
                value={avgTempC}
                onChange={(e) => setAvgTempC(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[10px] text-slate-400">{copy.liveSyncNote}</span>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.baglogLabel}
              </label>
              <input
                type="number"
                min="0"
                step="5"
                value={baglogCount}
                onChange={(e) => setBaglogCount(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.operatorLabel}
              </label>
              <input
                type="text"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="sm:col-span-7">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                {copy.notesLabel}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={copy.notesPlaceholder}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1116] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Sync Checkboxes */}
          <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {copy.syncTitle}:
            </span>
            {[
              { active: syncInventory, toggle: () => setSyncInventory((v) => !v), label: copy.syncInv },
              { active: syncLedger, toggle: () => setSyncLedger((v) => !v), label: copy.syncLedger },
              { active: syncBlockchain, toggle: () => setSyncBlockchain((v) => !v), label: copy.syncChain },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                role="checkbox"
                aria-checked={opt.active}
                onClick={opt.toggle}
                className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
              >
                <span
                  className={`w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                    opt.active
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1116]'
                  }`}
                >
                  {opt.active && <Check className="w-3 h-3" />}
                </span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Real-Time Calculated Summary & Anomaly Guardrails */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-[#0B1116] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {copy.liveSummaryTitle}
            </h3>
            {selectedChamber && (
              <span className="text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {selectedChamber.harvestReadinessPct}% ready
              </span>
            )}
          </div>

          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{copy.totalValueLabel}</p>
            <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              Rp {metrics.totalValueIdr.toLocaleString('id-ID')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {copy.netWeightLabel}
              </span>
              <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                {metrics.netSellableKg} kg
              </span>
              <span className="block text-[10px] font-mono tabular-nums text-slate-400">
                / {metrics.grossKg} kg bruto
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {copy.qualityScoreLabel}
              </span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  metrics.qualityScore >= 85
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : metrics.qualityScore >= 70
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {metrics.qualityScore}/100
              </span>
              <span className="block text-[10px] font-mono tabular-nums text-slate-400">
                Grade A {metrics.gradeAPct.toFixed(0)}%
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {copy.farmerShareLabel}
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                Rp {metrics.farmerShareIdr.toLocaleString('id-ID')}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {copy.coopMarginLabel}
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                Rp {metrics.coopMarginIdr.toLocaleString('id-ID')}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {copy.shrinkRateLabel}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  metrics.rejectPct > 10
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {metrics.rejectPct.toFixed(1)}%
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {copy.bioEffLabel}
              </span>
              <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                {metrics.biologicalEfficiencyPct !== undefined
                  ? `${metrics.biologicalEfficiencyPct}%`
                  : '—'}
              </span>
            </div>
          </div>

          {/* Anomaly / Quality Guardrails */}
          {anomalyWarnings.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-1 text-[11px] text-amber-800 dark:text-amber-300"
            >
              {anomalyWarnings.map((w, idx) => (
                <p key={idx} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          ) : (
            <p className="flex items-start gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{copy.warnOk}</span>
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting || metrics.grossKg <= 0}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-55 transition-colors whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{copy.submittingBtn}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{copy.submitBtn}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.resetBtn}
            </button>
          </div>

          {submitBanner && (
            <p
              role="status"
              className={`text-[11px] font-medium ${
                submitBanner.type === 'ok'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {submitBanner.text}
            </p>
          )}
        </div>
      </form>

      {/* Recent Harvest Logs Table */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {copy.recentTitle} ({filteredLogs.length})
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLogFilterChamber('ALL')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                logFilterChamber === 'ALL'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-[#0B1116] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {copy.allChambers}
            </button>
            {kumbungs.map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => setLogFilterChamber(node.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  logFilterChamber === node.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-[#0B1116] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {node.name}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-medium">{copy.colTime}</th>
                <th className="py-2 px-3 font-medium">{copy.colChamber}</th>
                <th className="py-2 px-3 font-medium">{copy.colBreakdown}</th>
                <th className="py-2 px-3 font-medium text-right">{copy.colValue}</th>
                <th className="py-2 px-3 font-medium text-center">{copy.colScore}</th>
                <th className="py-2 px-3 font-medium">{copy.colSync}</th>
                <th className="py-2 pl-2 text-right font-medium" aria-label="Action" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400 dark:text-slate-500">
                    {copy.emptyLogs}
                  </td>
                </tr>
              ) : (
                filteredLogs.slice(0, 8).map((log) => {
                  const syncedParts = [
                    log.syncedInventory ? 'Stok' : null,
                    log.syncedLedger ? 'Kas' : null,
                    log.syncedBlockchain ? 'Chain' : null,
                  ].filter(Boolean);

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/30 align-top"
                    >
                      <td className="py-2.5 pr-3 whitespace-nowrap font-mono tabular-nums">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {log.dateLabel}
                        </span>
                        <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">
                          {sessionMap[log.session]} · {log.avgTempC.toFixed(1)}°C
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {log.kumbungName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400">
                          {log.inventorySku ?? log.species.split(' (')[0]} · {log.operatorName}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {log.netSellableKg} kg
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                          A {log.gradeAKg} · B {log.gradeBKg} · Afkir {log.rejectKg}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          Rp {log.totalValueIdr.toLocaleString('id-ID')}
                        </span>
                        <span className="block text-[11px] text-emerald-600 dark:text-emerald-400">
                          80%: Rp {log.farmerShareIdr.toLocaleString('id-ID')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            log.qualityScore >= 85
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : log.qualityScore >= 70
                                ? 'text-sky-600 dark:text-sky-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {log.qualityScore}
                        </span>
                        {log.biologicalEfficiencyPct !== undefined && (
                          <span className="block text-[10px] text-slate-400">
                            BE {log.biologicalEfficiencyPct}%
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {syncedParts.length > 0 ? syncedParts.join(' · ') : '—'}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void onDeleteHarvestLog(log.id)}
                          aria-label={copy.deleteAria}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
