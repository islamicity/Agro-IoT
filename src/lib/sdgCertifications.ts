import type { Language } from '../types/platform';

export type SdgCode = 'SDG 2' | 'SDG 4' | 'SDG 6' | 'SDG 8' | 'SDG 9' | 'SDG 12' | 'SDG 13' | 'SDG 17';

export interface VerifiedCertificateRecord {
  id: string;
  imagePath: string;
  title: string;
  eventTitle: string;
  certificateNumber: string;
  recipientName: string;
  role: string;
  issuer: string;
  issuerShort: string;
  issueDate: string;
  learningHoursJp: number;
  signatories: Array<{ role: string; name: string }>;
  sdgs: SdgCode[];
  auditNotes: Record<Language, string[]>;
}

export interface SdgChecklistItem {
  id: string;
  label: Record<Language, string>;
  defaultChecked?: boolean;
}

export interface SdgCertificationRecommendation {
  id: string;
  name: string;
  authority: string;
  sdgs: SdgCode[];
  horizon: 'short' | 'medium' | 'long';
  horizonLabel: Record<Language, string>;
  category: Record<Language, string>;
  rationale: Record<Language, string>;
  kaffahEvidence: Record<Language, string>;
  checklist: SdgChecklistItem[];
}

export const KOMPOS_CERTIFICATE: VerifiedCertificateRecord = {
  id: 'cert-kompos-2026-022',
  imagePath: '/assets/aistudio/Sertifikat_Jamur_Tiram_f8eb473a.png',
  title: 'Sertifikat Sekolah Tani',
  eventTitle: 'Peluang Usaha Budidaya Jamur Tiram',
  certificateNumber: 'KPD10-022 /EVENT/KOMPOS//IX/2026',
  recipientName: 'Benn Al Islamicty',
  role: 'Peserta Sekolah Tani',
  issuer: 'Komunitas Petani Depok Sejahtera (KOMPOS)',
  issuerShort: 'KOMPOS',
  issueDate: '29 November 2026',
  learningHoursJp: 2,
  signatories: [
    { role: 'Ketua Kompos', name: 'Dede Sahlan' },
    { role: 'Narasumber', name: 'Gandi Dwi Krisnaji' },
  ],
  sdgs: ['SDG 2', 'SDG 4', 'SDG 8', 'SDG 17'],
  auditNotes: {
    id: [
      'Kode bulan Romawi pada nomor sertifikat tertulis "IX" (September) dengan garis miring ganda ("//"), sementara tanggal kegiatan "29 November 2026" (seharusnya "XI"). Ajukan surat ralat/revisi ke KOMPOS jika digunakan untuk audit resmi.',
      'Pastikan ejaan nama penerima "Benn Al Islamicty" sesuai KTP atau akta pengurus koperasi (cek apakah kurang huruf "i" pada "Islamicity").',
      'Lampirkan silabus/materi dan bukti praktik kumbung untuk melengkapi beban 2 JP menuju sertifikasi kompetensi resmi.',
    ],
    en: [
      'The certificate number lists Roman month "IX" (September) with a double slash ("//"), while the event date reads "29 November 2026" (should be "XI"). Request a corrected reissue from KOMPOS before formal audits.',
      'Verify the recipient spelling "Benn Al Islamicty" matches legal ID or cooperative bylaws (check whether an "i" is missing in "Islamicity").',
      'Attach training syllabus/attendance and hands-on cultivation logs to expand these 2 learning hours (JP) toward formal competency assessment.',
    ],
    ar: [
      'يحمل رقم الشهادة الشهر الروماني "IX" (سبتمبر) مع شرطة مائلة مزدوجة ("//")، بينما تاريخ الفعالية هو "29 November 2026" (المفترض "XI"). يُنصح بطلب تصحيح قبل التدقيق الرسمي.',
      'تحقّق من مطابقة تهجئة اسم المستلم "Benn Al Islamicty" للوثائق الرسمية.',
      'أرفق المنهج التدريبي وسجل الممارسة الميدانية لتعزيز ساعتي التدريب (2 JP) عند التقديم لاعتماد الكفاءة المهنية.',
    ],
  },
};

export const SDG_CERTIFICATION_RECOMMENDATIONS: SdgCertificationRecommendation[] = [
  {
    id: 'bnsp-jamur',
    name: 'Sertifikasi Kompetensi Budidaya Jamur (SKKNI / BNSP)',
    authority: 'BNSP · LSP Pertanian Nasional',
    sdgs: ['SDG 4', 'SDG 8', 'SDG 17'],
    horizon: 'short',
    horizonLabel: {
      id: 'Prioritas 1–3 Bulan',
      en: 'Priority 1–3 Months',
      ar: 'أولوية 1–3 أشهر',
    },
    category: {
      id: 'Kompetensi SDM & Kemitraan',
      en: 'Workforce Competency & Partnership',
      ar: 'كفاءة الكوادر والشراكات',
    },
    rationale: {
      id: 'Langkah lanjutan langsung dari sertifikat Sekolah Tani KOMPOS (2 JP) untuk membuktikan kompetensi teknis pengelola kumbung secara nasional.',
      en: 'Direct formal upgrade from the KOMPOS Farmer School certificate (2 JP) validating technical cultivation competency nationwide.',
      ar: 'الخطوة الرسمية التالية مباشرةً لشهادة KOMPOS (2 JP) لإثبات الكفاءة الفنية لإدارة بيوت الفطر وطنياً.',
    },
    kaffahEvidence: {
      id: 'Sertifikat KOMPOS No. KPD10-022 (2 JP) & log operasional kumbung aktif.',
      en: 'KOMPOS certificate KPD10-022 (2 JP) & active chamber operational logs.',
      ar: 'شهادة KOMPOS رقم KPD10-022 (2 JP) وسجلات التشغيل النشطة.',
    },
    checklist: [
      {
        id: 'bnsp-1',
        label: {
          id: 'Sertifikat pelatihan dasar budidaya jamur tiram (KOMPOS, 2 JP)',
          en: 'Foundational oyster mushroom training certificate (KOMPOS, 2 JP)',
          ar: 'شهادة التدريب الأساسي لزراعة الفطر المحاري (KOMPOS، 2 JP)',
        },
        defaultChecked: true,
      },
      {
        id: 'bnsp-2',
        label: {
          id: 'Konfirmasi revisi nomor sertifikat (IX → XI) & ejaan nama ke KOMPOS',
          en: 'Request certificate number fix (IX → XI) & name spelling check from KOMPOS',
          ar: 'طلب تصحيح رقم الشهادة (IX → XI) وتهجئة الاسم من KOMPOS',
        },
      },
      {
        id: 'bnsp-3',
        label: {
          id: 'Susun portofolio praktik 1 siklus penuh (inokulasi hingga panen)',
          en: 'Compile 1 full-cycle cultivation portfolio (inoculation through harvest)',
          ar: 'إعداد ملف عملي لدورة كاملة (من التلقيح حتى الحصاد)',
        },
      },
      {
        id: 'bnsp-4',
        label: {
          id: 'Daftar uji kompetensi TUK bersama jaringan kelompok tani KOMPOS',
          en: 'Register for accredited competency assessment via KOMPOS farmer network',
          ar: 'التسجيل لاختبار الكفاءة عبر شبكة مزارعي KOMPOS',
        },
      },
    ],
  },
  {
    id: 'halal-bpjph',
    name: 'Sertifikasi Halal BPJPH (SJPH — Segar & Olahan)',
    authority: 'BPJPH Kemenag RI · LPH / P3H',
    sdgs: ['SDG 8', 'SDG 12'],
    horizon: 'short',
    horizonLabel: {
      id: 'Prioritas 0–2 Bulan',
      en: 'Priority 0–2 Months',
      ar: 'أولوية 0–2 شهر',
    },
    category: {
      id: 'Keamanan & Nilai Syariah',
      en: 'Halal Assurance & Sharia Value',
      ar: 'ضمان الحلال والقيمة الشرعية',
    },
    rationale: {
      id: 'Memperkuat identitas koperasi syariah 4B Kaffah serta membuka akses pasar ritel modern, katering, dan ekspor untuk produk jamur tiram kering dan olahan.',
      en: 'Strengthens 4B Kaffah cooperative Sharia positioning and unlocks modern retail, culinary, and export demand for dried and processed mushroom SKUs.',
      ar: 'يعزّز هوية التعاونية الشرعية ويفتح أسواق التجزئة والمطاعم والتصدير للمنتجات المجففة والمصنّعة.',
    },
    kaffahEvidence: {
      id: 'Ketelusuran batch blockchain, daftar SKU gudang & bagi hasil syariah 80/20.',
      en: 'Blockchain batch traceability, warehouse SKU register & 80/20 Sharia profit-sharing.',
      ar: 'تتبع الدفعات عبر البلوكشين وسجل المخزون وتقاسم الأرباح 80/20.',
    },
    checklist: [
      {
        id: 'halal-1',
        label: {
          id: 'Pencatatan kode batch & daftar bahan baku/media baglog',
          en: 'Batch code logging & raw material / baglog substrate registry',
          ar: 'تسجيل رموز الدفعات وقائمة المواد الأولية والركيزة',
        },
        defaultChecked: true,
      },
      {
        id: 'halal-2',
        label: {
          id: 'Verifikasi NIB OSS-RBA koperasi pada akun SIHALAL',
          en: 'Verify cooperative NIB OSS-RBA inside the SIHALAL portal',
          ar: 'التحقق من السجل التجاري للتعاونية في بوابة SIHALAL',
        },
      },
      {
        id: 'halal-3',
        label: {
          id: 'Tunjuk penyelia halal & dokumentasikan SOP pencucian/pengemasan',
          en: 'Assign a halal supervisor & document washing/packaging SOPs',
          ar: 'تعيين مشرف حلال وتوثيق إجراءات الغسل والتعبئة',
        },
      },
    ],
  },
  {
    id: 'prima-okkpd',
    name: 'Sertifikasi PSAT Prima 3 / Prima 2 (Aman Konsumsi)',
    authority: 'Kementerian Pertanian RI · OKKPD Jawa Barat',
    sdgs: ['SDG 2', 'SDG 12'],
    horizon: 'short',
    horizonLabel: {
      id: 'Prioritas 1–3 Bulan',
      en: 'Priority 1–3 Months',
      ar: 'أولوية 1–3 أشهر',
    },
    category: {
      id: 'Ketahanan & Keamanan Pangan',
      en: 'Food Security & Safety',
      ar: 'الأمن والسلامة الغذائية',
    },
    rationale: {
      id: 'Standar resmi pangan segar bebas residu pestisida berbahaya untuk jamur tiram segar agar dapat memasok supermarket, hotel, dan program pangan bergizi.',
      en: 'Official fresh-produce safety standard confirming residue-free oyster mushrooms for supermarkets, hospitality, and institutional food programs.',
      ar: 'معيار رسمي لسلامة الأغذية الطازجة وخلوها من بقايا المبيدات لتوريد الفطر للأسواق الكبرى والفنادق.',
    },
    kaffahEvidence: {
      id: 'Riwayat suhu, kelembapan, CO2 otomatis & log rantai dingin pengiriman.',
      en: 'Automated temp, humidity, CO2 records & cold-chain delivery logs.',
      ar: 'سجلات الحرارة والرطوبة وثاني أكسيد الكربون وسلسلة التبريد.',
    },
    checklist: [
      {
        id: 'prima-1',
        label: {
          id: 'Pemetaan koordinat lokasi kumbung & pencatatan panen harian',
          en: 'Coordinate mapping of active chambers & daily harvest logbook',
          ar: 'توثيق إحداثيات البيوت النشطة وسجل الحصاد اليومي',
        },
        defaultChecked: true,
      },
      {
        id: 'prima-2',
        label: {
          id: 'Dokumentasikan SOP sanitasi ruang kumbung & sterilisasi UV',
          en: 'Document chamber sanitation & UV sterilization SOPs',
          ar: 'توثيق إجراءات التعقيم بالأشعة فوق البنفسجية ونظافة البيوت',
        },
        defaultChecked: true,
      },
      {
        id: 'prima-3',
        label: {
          id: 'Uji laboratorium residu kimia/logam berat sampel jamur segar',
          en: 'Lab test fresh mushroom samples for chemical/heavy-metal residues',
          ar: 'إجراء فحص مخبري لعينات الفطر للتأكد من خلوها من الملوثات',
        },
      },
      {
        id: 'prima-4',
        label: {
          id: 'Ajukan inspeksi lapang registrasi PSAT ke OKKPD Provinsi',
          en: 'Submit PSAT field inspection application to provincial OKKPD',
          ar: 'تقديم طلب المعاينة الميدانية لهيئة سلامة الأغذية الزراعية',
        },
      },
    ],
  },
  {
    id: 'organik-sni',
    name: 'Sertifikasi Pertanian Organik (SNI 6729:2016)',
    authority: 'KAN · Lembaga Sertifikasi Organik (LSO)',
    sdgs: ['SDG 2', 'SDG 6', 'SDG 12', 'SDG 13'],
    horizon: 'medium',
    horizonLabel: {
      id: 'Menengah 3–9 Bulan',
      en: 'Mid-Term 3–9 Months',
      ar: 'متوسط 3–9 أشهر',
    },
    category: {
      id: 'Budidaya Berkelanjutan & Sirkular',
      en: 'Sustainable & Circular Farming',
      ar: 'الزراعة المستدامة والدائرية',
    },
    rationale: {
      id: 'Memanfaatkan media serbuk kayu alami tanpa bahan kimia sintetis serta daur ulang limbah baglog bekas (SMS) menjadi kompos organik bernilai tambah bersama KOMPOS.',
      en: 'Capitalizes on synthetic-free sawdust substrates and circular composting of spent mushroom substrate (SMS) alongside the KOMPOS community.',
      ar: 'يستثمر في ركيزة نشارة الخشب الخالية من المواد الكيميائية وإعادة تدوير المخلفات إلى سماد عضوي بالتعاون مع KOMPOS.',
    },
    kaffahEvidence: {
      id: 'Rekaman penghematan air misting (L), efisiensi biologis & limbah zero-waste.',
      en: 'Automated misting water savings (L), biological efficiency & zero-waste logs.',
      ar: 'بيانات توفير مياه الضباب والكفاءة البيولوجية وإدارة المخلفات الصفرية.',
    },
    checklist: [
      {
        id: 'org-1',
        label: {
          id: 'Audit sumber serbuk gergaji & dedak bebas pengawet kimia',
          en: 'Audit sawdust and bran suppliers for untreated, chemical-free inputs',
          ar: 'تدقيق موردي نشارة الخشب والنخالة لضمان خلوها من المواد الحافظة',
        },
      },
      {
        id: 'org-2',
        label: {
          id: 'Buat buku log daur ulang baglog bekas menjadi kompos pertanian',
          en: 'Maintain a logbook tracking spent baglog composting cycles',
          ar: 'إنشاء سجل لإعادة تدوير أكياس الركيزة المستهلكة إلى سماد',
        },
      },
      {
        id: 'org-3',
        label: {
          id: 'Siapkan Sistem Kendali Internal (ICS) koperasi untuk sertifikasi kelompok',
          en: 'Establish a cooperative Internal Control System (ICS) for group certification',
          ar: 'تأسيس نظام رقابة داخلية للتعاونية للحصول على الاعتماد الجماعي',
        },
      },
      {
        id: 'org-4',
        label: {
          id: 'Pengujian kualitas air misting kumbung sesuai baku mutu organik',
          en: 'Test chamber misting water quality against organic input standards',
          ar: 'فحص جودة مياه الترطيب وفق معايير الإنتاج العضوي',
        },
      },
    ],
  },
  {
    id: 'spppirt-cppob',
    name: 'Izin SPP-IRT / NIB OSS-RBA & CPPOB Olahan',
    authority: 'Pemda / Dinas Kesehatan · BPOM RI',
    sdgs: ['SDG 8', 'SDG 9', 'SDG 12'],
    horizon: 'short',
    horizonLabel: {
      id: 'Prioritas 1–2 Bulan',
      en: 'Priority 1–2 Months',
      ar: 'أولوية 1–2 شهر',
    },
    category: {
      id: 'Hilirisasi & Nilai Tambah UMKM',
      en: 'Value-Added Processing & MSME',
      ar: 'التصنيع الغذائي والقيمة المضافة',
    },
    rationale: {
      id: 'Meningkatkan umur simpan panen berlebih menjadi jamur kering, keripik, atau kaldu jamur agar susut pangan (food loss) turun dan margin petani naik.',
      en: 'Converts surplus daily harvests into dried mushrooms, chips, or seasoning—reducing post-harvest food loss while boosting farmer margins.',
      ar: 'يحوّل فائض الحصاد إلى فطر مجفف ومنتجات مصنّعة مما يقلل الفاقد الغذائي ويرفع دخل المزارعين.',
    },
    kaffahEvidence: {
      id: 'Katalog produk olahan POS, label QR inventaris & laporan PDF resmi.',
      en: 'POS processed SKU catalog, QR inventory labels & stamped PDF reports.',
      ar: 'كتالوج المنتجات المصنّعة وملصقات QR وتقارير PDF الرسمية.',
    },
    checklist: [
      {
        id: 'pirt-1',
        label: {
          id: 'Label kemasan memuat SKU, kode batch & QR ketelusuran inventaris',
          en: 'Packaging labels include SKU, batch code & traceability QR',
          ar: 'تضمين رمز المنتج والدفعة ورمز QR على عبوات البيع',
        },
        defaultChecked: true,
      },
      {
        id: 'pirt-2',
        label: {
          id: 'Ikuti Penyuluhan Keamanan Pangan (PKP) untuk penanggung jawab produksi',
          en: 'Complete Food Safety Extension (PKP) training for production lead',
          ar: 'إتمام تدريب التوعية بسلامة الغذاء لمسؤول الإنتاج',
        },
      },
      {
        id: 'pirt-3',
        label: {
          id: 'Pemisahan ruang pascapanen, pengeringan & penyimpanan kering',
          en: 'Separate post-harvest handling, drying & dry-storage zones',
          ar: 'فصل مناطق ما بعد الحصاد والتجفيف والتخزين الجاف',
        },
      },
    ],
  },
  {
    id: 'indogap-esg',
    name: 'Kesiapan IndoGAP & Pelaporan ESG / ISO 14001',
    authority: 'Kementan / Lembaga Sertifikasi Terakreditasi',
    sdgs: ['SDG 6', 'SDG 9', 'SDG 13', 'SDG 17'],
    horizon: 'long',
    horizonLabel: {
      id: 'Jangka Panjang 9–18 Bulan',
      en: 'Long-Term 9–18 Months',
      ar: 'طويل المدى 9–18 شهراً',
    },
    category: {
      id: 'Aksi Iklim & Tata Kelola ESG',
      en: 'Climate Action & ESG Governance',
      ar: 'العمل المناخي وحوكمة ESG',
    },
    rationale: {
      id: 'Memanfaatkan data otomatis hemat air (L) dan intensitas energi (kWh/kg) sebagai bukti terukur untuk mengakses pembiayaan hijau, CSR korporat, dan buyer ekspor.',
      en: 'Turns automated water savings (L) and energy intensity (kWh/kg) into verifiable ESG proof for green financing, corporate CSR, and export buyers.',
      ar: 'يحوّل بيانات توفير المياه وكفاءة الطاقة إلى أدلة قابلة للتدقيق للحصول على التمويل الأخضر وشراكات التصدير.',
    },
    kaffahEvidence: {
      id: 'Laporan PDF resmi berstempel SHA-256, metrik IoT & jejaring koperasi.',
      en: 'SHA-256 stamped official PDF reports, IoT metrics & cooperative network.',
      ar: 'تقارير PDF الرسمية المختومة بـ SHA-256 وبيانات الاستشعار.',
    },
    checklist: [
      {
        id: 'esg-1',
        label: {
          id: 'Pencatatan otomatis penghematan air (L) & energi (kWh/kg) per kumbung',
          en: 'Automated per-chamber water savings (L) & energy (kWh/kg) tracking',
          ar: 'تتبع آلي لتوفير المياه والطاقة لكل بيت استزراع',
        },
        defaultChecked: true,
      },
      {
        id: 'esg-2',
        label: {
          id: 'Penerbitan laporan resmi operasional & keuangan berstempel digital SHA-256',
          en: 'Issuance of SHA-256 digitally stamped operational & financial PDF reports',
          ar: 'إصدار تقارير PDF تشغيلية ومالية رسمية بختم SHA-256',
        },
        defaultChecked: true,
      },
      {
        id: 'esg-3',
        label: {
          id: 'Susun baseline emisi karbon tahunan & target efisiensi energi terbarukan',
          en: 'Establish annual carbon baseline & renewable-energy efficiency targets',
          ar: 'إعداد خط أساس سنوي للانبعاثات وأهداف كفاءة الطاقة المتجددة',
        },
      },
      {
        id: 'esg-4',
        label: {
          id: 'Audit internal lingkungan tahunan bersama mitra komunitas KOMPOS',
          en: 'Run annual environmental internal audit with KOMPOS community partners',
          ar: 'إجراء تدقيق بيئي داخلي سنوي مع شركاء KOMPOS',
        },
      },
    ],
  },
];

export const SDG_STORAGE_KEY = 'kaffah_sdg_cert_checks_v1';

export function buildDefaultSdgChecks(): Record<string, boolean> {
  const initial: Record<string, boolean> = {};
  for (const cert of SDG_CERTIFICATION_RECOMMENDATIONS) {
    for (const item of cert.checklist) {
      if (item.defaultChecked) {
        initial[item.id] = true;
      }
    }
  }
  return initial;
}

export function loadSavedSdgChecks(): Record<string, boolean> {
  const defaults = buildDefaultSdgChecks();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SDG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return { ...defaults, ...(parsed as Record<string, boolean>) };
  } catch {
    return defaults;
  }
}
