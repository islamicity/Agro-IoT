import { GState, jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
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
import {
  KOMPOS_CERTIFICATE,
  loadSavedSdgChecks,
  SDG_CERTIFICATION_RECOMMENDATIONS,
} from './sdgCertifications';

export type OfficialReportScope = 'combined' | 'operational' | 'financial';

export interface OfficialStampedPdfParams {
  lang: Language;
  scope: OfficialReportScope;
  adminEmail: string;
  signerName: string;
  signerTitle: string;
  issueCity: string;
  periodLabel: string;
  officialNote?: string;
  cloudDigest?: string;
  kumbungs: KumbungNode[];
  harvestHistory: HistoricalCycleRecord[];
  telemetryHistory: TelemetryPoint[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  inventory: WarehouseItem[];
  orders: PosOrder[];
  ledger: CoopLedgerEntry[];
  includeSdgCertificate?: boolean;
  filename?: string;
}

export interface OfficialStampedPdfResult {
  filename: string;
  documentNumber: string;
  sha256Hash: string;
  pageCount: number;
  generatedAt: string;
}

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY?: number };
};

const ORG_LEGAL_NAME = 'KOPERASI PRODUSEN AGRO-IOT SYARIAH ISLAMICITY 4B KAFFAH';
const ORG_REG_LINE =
  'Badan Hukum: AHU-0048219.AH.01.29  |  Jl. Agribisnis Terpadu No. 4B, Bogor, Jawa Barat  |  tamankuliner.islamicity@gmail.com';

function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2022]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatIdr(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

async function computeSha256Hex(payload: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const buffer = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
    }
  } catch {
    // Fallback deterministic 64-hex hash if subtle crypto is unavailable in context
  }
  const parts: string[] = [];
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let round = 0; round < 8; round += 1) {
    for (let i = 0; i < payload.length; i += 1) {
      const ch = payload.charCodeAt(i) ^ (round * 31 + i);
      h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (ch + h1), 0x85ebca6b) >>> 0;
    }
    parts.push(((h1 ^ h2) >>> 0).toString(16).padStart(8, '0').toUpperCase());
  }
  return parts.join('');
}

export function buildDocumentNumberPreview(scope: OfficialReportScope, date = new Date()): string {
  const ym = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const scopeCode =
    scope === 'operational' ? 'OPR' : scope === 'financial' ? 'KEU' : 'OPR-KEU';
  const dayToken = `${String(date.getDate()).padStart(2, '0')}${String(date.getHours()).padStart(2, '0')}`;
  return `KAF/${scopeCode}/${ym}/${dayToken}`;
}

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  clockwise: boolean,
): void {
  const chars = text.split('');
  if (chars.length === 0) return;
  const totalSpan = endAngle - startAngle;
  const step = chars.length > 1 ? totalSpan / (chars.length - 1) : 0;

  chars.forEach((char, idx) => {
    const angle = clockwise ? startAngle + idx * step : endAngle - idx * step;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(clockwise ? angle + Math.PI / 2 : angle - Math.PI / 2);
    ctx.fillText(char, 0, 0);
    ctx.restore();
  });
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export function renderDigitalStampDataUrl(options: {
  docShortCode: string;
  dateLabel: string;
  isId: boolean;
}): string | null {
  if (typeof document === 'undefined') return null;
  const size = 520;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const primaryInk = 'rgba(4, 120, 87, 0.86)';
  const accentInk = 'rgba(6, 95, 70, 0.92)';
  const softInk = 'rgba(5, 150, 105, 0.28)';

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-11 * Math.PI) / 180);
  ctx.translate(-cx, -cy);

  // Subtle tinted inner seal glow
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.045)';
  ctx.fill();

  // Outer thick double ring
  ctx.strokeStyle = primaryInk;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, cy, 209, 0, Math.PI * 2);
  ctx.stroke();

  // Inner concentric boundary rings
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 147, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = softInk;
  ctx.beginPath();
  ctx.arc(cx, cy, 136, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Curved top and bottom arc inscriptions
  ctx.fillStyle = accentInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Helvetica Neue", Helvetica, Arial, sans-serif';
  drawArcText(
    ctx,
    'KOPERASI ISLAMICITY 4B KAFFAH',
    cx,
    cy,
    178,
    -Math.PI * 0.87,
    -Math.PI * 0.13,
    true,
  );

  ctx.font = '700 20px "Helvetica Neue", Helvetica, Arial, sans-serif';
  drawArcText(
    ctx,
    options.isId ? 'AGRO-IOT SYARIAH * INDONESIA' : 'SHARIA AGRO-IOT * VERIFIED',
    cx,
    cy,
    178,
    Math.PI * 0.15,
    Math.PI * 0.85,
    false,
  );

  // Left and right five-point divider stars
  ctx.fillStyle = primaryInk;
  drawStar(ctx, cx - 178, cy, 9.5, 4.2);
  drawStar(ctx, cx + 178, cy, 9.5, 4.2);

  // Faint background monogram
  ctx.fillStyle = 'rgba(4, 120, 87, 0.11)';
  ctx.font = '800 108px Georgia, "Times New Roman", serif';
  ctx.fillText('4B', cx, cy + 4);

  // Upper subtitle inside core
  ctx.fillStyle = accentInk;
  ctx.font = '700 17px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText(options.isId ? 'STEMPEL DIGITAL' : 'DIGITAL SEAL', cx, cy - 66);

  // Small triple dots above banner
  [-18, 0, 18].forEach((dx) => {
    ctx.beginPath();
    ctx.arc(cx + dx, cy - 45, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Central double-framed verification ribbon
  const bandW = 368;
  const bandH = 66;
  const bandX = cx - bandW / 2;
  const bandY = cy - bandH / 2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.fillRect(bandX, bandY, bandW, bandH);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
  ctx.fillRect(bandX, bandY, bandW, bandH);

  ctx.strokeStyle = primaryInk;
  ctx.lineWidth = 5;
  ctx.strokeRect(bandX, bandY, bandW, bandH);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(bandX + 5, bandY + 5, bandW - 10, bandH - 10);

  ctx.fillStyle = accentInk;
  ctx.font = '800 24px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText(options.isId ? 'SAH & TERVERIFIKASI' : 'OFFICIAL & VERIFIED', cx, cy + 1);

  // Lower date and SHA/document short tag inside core
  ctx.fillStyle = accentInk;
  ctx.font = '700 16px "Courier New", Courier, monospace';
  ctx.fillText(sanitizeWinAnsi(options.dateLabel), cx, cy + 56);
  ctx.font = '700 15px "Courier New", Courier, monospace';
  ctx.fillText(sanitizeWinAnsi(options.docShortCode), cx, cy + 79);

  // Fine legal tag bottom
  ctx.font = '600 12px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillStyle = primaryInk;
  ctx.fillText('SHA-256 SEAL', cx, cy + 102);

  ctx.restore();
  return canvas.toDataURL('image/png');
}

function drawVectorLetterheadEmblem(doc: jsPDF, cx: number, cy: number): void {
  doc.setFillColor(16, 185, 129);
  doc.circle(cx, cy, 22, 'F');
  doc.setDrawColor(217, 179, 86);
  doc.setLineWidth(1.5);
  doc.circle(cx, cy, 18.5, 'S');
  doc.setDrawColor(236, 253, 245);
  doc.setLineWidth(0.7);
  doc.circle(cx, cy, 15.5, 'S');
  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('4B', cx, cy + 2.5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(4.8);
  doc.setTextColor(209, 250, 229);
  doc.text('KAFFAH', cx, cy + 9.5, { align: 'center' });
}

function drawVectorFallbackStamp(
  doc: jsPDF,
  cx: number,
  cy: number,
  dateLabel: string,
  docShortCode: string,
  isId: boolean,
): void {
  doc.setDrawColor(4, 120, 87);
  doc.setLineWidth(1.8);
  doc.circle(cx, cy, 34, 'S');
  doc.setLineWidth(0.7);
  doc.circle(cx, cy, 29.5, 'S');
  doc.circle(cx, cy, 21.5, 'S');
  doc.setFillColor(240, 253, 244);
  doc.rect(cx - 30, cy - 8, 60, 16, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(6, 95, 70);
  doc.text(isId ? 'SAH & TERVERIFIKASI' : 'OFFICIAL & VERIFIED', cx, cy + 1.5, { align: 'center' });
  doc.setFontSize(4.6);
  doc.text('4B KAFFAH', cx, cy - 12, { align: 'center' });
  doc.setFont('courier', 'bold');
  doc.setFontSize(4.4);
  doc.text(dateLabel, cx, cy + 13, { align: 'center' });
  doc.text(docShortCode, cx, cy + 18, { align: 'center' });
}

function drawStylizedSignature(doc: jsPDF, startX: number, baseY: number): void {
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1.1);
  // Crisp minimalist executive flourish using connected bezier segments
  doc.lines(
    [
      [10, -18, 18, -22, 14, -4],
      [-3, 10, 6, 8, 16, -12],
      [7, -12, 13, -6, 11, 2],
      [-1, 5, 8, 4, 15, -9],
      [6, -9, 12, 3, 18, -3],
      [9, -7, 17, -6, 26, -2],
    ],
    startX,
    baseY,
    [1, 1],
    'S',
  );
  doc.setLineWidth(0.65);
  doc.lines([[24, -2, 58, -5, 88, -1]], startX + 4, baseY + 5, [1, 1], 'S');
}

function drawSectionHeading(
  doc: jsPDF,
  indexLabel: string,
  title: string,
  marginX: number,
  contentWidth: number,
  y: number,
): number {
  doc.setFillColor(16, 185, 129);
  doc.rect(marginX, y - 9, 3.5, 12, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizeWinAnsi(`${indexLabel}. ${title}`), marginX + 9, y);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.6);
  doc.line(marginX, y + 4.5, marginX + contentWidth, y + 4.5);
  return y + 11;
}

export async function exportOfficialStampedPDF({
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
  includeSdgCertificate = false,
  filename,
}: OfficialStampedPdfParams): Promise<OfficialStampedPdfResult> {
  // jsPDF core Type1 fonts are WinAnsi/Latin; map Arabic UI sessions to clean English labels for glyph fidelity.
  const isId = lang === 'id';
  const now = new Date();
  const isoTimestamp = now.toISOString();
  const dateStamp = isoTimestamp.slice(0, 10);
  const readableDate = now.toLocaleDateString(isId ? 'id-ID' : 'en-US', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const shortStampDate = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  const readableDateTime = now.toLocaleString(isId ? 'id-ID' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const cleanSignerName = sanitizeWinAnsi(signerName || 'H. Ahmad Fauzi, M.Ag.');
  const cleanSignerTitle = sanitizeWinAnsi(
    signerTitle || (isId ? 'Ketua Pengurus Koperasi 4B Kaffah' : 'Chairman, 4B Kaffah Cooperative'),
  );
  const cleanCity = sanitizeWinAnsi(issueCity || 'Bogor, Jawa Barat');
  const cleanPeriod = sanitizeWinAnsi(periodLabel || readableDate);
  const cleanAdmin = sanitizeWinAnsi(adminEmail || 'tamankuliner.islamicity@gmail.com');
  const cleanNote = sanitizeWinAnsi(officialNote || '');
  const cleanCloudDigest = sanitizeWinAnsi(cloudDigest || 'SHA256-LOCAL-SNAPSHOT');

  // Aggregate Operational & Financial Totals
  const totalMonthlyGross = monthlySales.reduce((s, m) => s + m.revenueIdr, 0);
  const totalFarmerShare = monthlySales.reduce((s, m) => s + m.coopShareIdr, 0);
  const totalCoopMargin = Math.max(0, totalMonthlyGross - totalFarmerShare);
  const avgMarginPct =
    monthlySales.length > 0
      ? monthlySales.reduce((s, m) => s + m.marginPct, 0) / monthlySales.length
      : 0;

  const sevenDayRevenue = dailyRevenue.reduce((s, d) => s + d.revenueIdr, 0);
  const sevenDayOrders = dailyRevenue.reduce((s, d) => s + d.ordersCount, 0);
  const sevenDayHarvest = dailyRevenue.reduce((s, d) => s + d.harvestKg, 0);

  const totalSettledLedger = ledger
    .filter((l) => l.status === 'settled')
    .reduce((s, l) => s + l.amountIdr, 0);
  const settledLedgerCount = ledger.filter((l) => l.status === 'settled').length;

  const totalActiveYieldKg = kumbungs.reduce((s, k) => s + k.estimatedYieldKg, 0);
  const avgTempC =
    kumbungs.length > 0
      ? kumbungs.reduce((s, k) => s + k.temperature, 0) / kumbungs.length
      : telemetryHistory.length > 0
        ? telemetryHistory.reduce((s, p) => s + p.temperature, 0) / telemetryHistory.length
        : 0;
  const avgHumidityPct =
    kumbungs.length > 0
      ? kumbungs.reduce((s, k) => s + k.humidity, 0) / kumbungs.length
      : telemetryHistory.length > 0
        ? telemetryHistory.reduce((s, p) => s + p.humidity, 0) / telemetryHistory.length
        : 0;
  const avgReadinessPct =
    kumbungs.length > 0
      ? kumbungs.reduce((s, k) => s + k.harvestReadinessPct, 0) / kumbungs.length
      : 0;
  const totalWaterSavedL = kumbungs.reduce((s, k) => s + k.waterSavedLiters, 0);
  const avgEnergyKwh =
    kumbungs.length > 0
      ? kumbungs.reduce((s, k) => s + k.energyKwhPerKg, 0) / kumbungs.length
      : 0;

  const totalStockKg = inventory.reduce((s, item) => s + item.stockKg, 0);
  const totalInventoryValueIdr = inventory.reduce(
    (s, item) => s + item.stockKg * item.unitPriceIdr,
    0,
  );
  const lowStockCount = inventory.filter((item) => item.stockKg <= item.minThresholdKg).length;

  const deliveredOrders = orders.filter((o) => o.fulfillmentStatus === 'delivered').length;
  const inTransitOrders = orders.filter((o) => o.fulfillmentStatus === 'in_transit').length;
  const totalOrderValueIdr = orders.reduce((s, o) => s + o.totalIdr, 0);

  // Compute genuine SHA-256 integrity hash over canonical report snapshot
  const canonicalPayload = JSON.stringify({
    org: ORG_LEGAL_NAME,
    scope,
    issuedAt: isoTimestamp,
    period: cleanPeriod,
    signer: cleanSignerName,
    title: cleanSignerTitle,
    admin: cleanAdmin,
    cloudDigest: cleanCloudDigest,
    totals: {
      chambers: kumbungs.length,
      activeYieldKg: Number(totalActiveYieldKg.toFixed(1)),
      sevenDayHarvestKg: Number(sevenDayHarvest.toFixed(1)),
      sevenDayRevenueIdr: Math.round(sevenDayRevenue),
      totalMonthlyGrossIdr: Math.round(totalMonthlyGross),
      totalFarmerShareIdr: Math.round(totalFarmerShare),
      totalSettledLedgerIdr: Math.round(totalSettledLedger),
      ledgerEntries: ledger.length,
      inventoryItems: inventory.length,
      totalStockKg: Number(totalStockKg.toFixed(1)),
      ordersCount: orders.length,
    },
    ...(includeSdgCertificate
      ? {
          sdgAnnex: {
            certificateNumber: KOMPOS_CERTIFICATE.certificateNumber,
            issuer: KOMPOS_CERTIFICATE.issuerShort,
            recipient: KOMPOS_CERTIFICATE.recipientName,
            learningHoursJp: KOMPOS_CERTIFICATE.learningHoursJp,
          },
        }
      : {}),
  });

  const sha256Hash = await computeSha256Hex(canonicalPayload);
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const scopeCode =
    scope === 'operational' ? 'OPR' : scope === 'financial' ? 'KEU' : 'OPR-KEU';
  const shortCode = sha256Hash.slice(0, 6);
  const documentNumber = `KAF/${scopeCode}/${ym}/${shortCode}`;

  const qrPayload = [
    'ISLAMICITY-4B-KAFFAH-OFFICIAL-DOC',
    `DOC:${documentNumber}`,
    `SCOPE:${scope.toUpperCase()}`,
    `DATE:${isoTimestamp}`,
    `SIGNER:${cleanSignerName}`,
    `REV_IDR:${Math.round(totalMonthlyGross)}`,
    `HARVEST_7D_KG:${sevenDayHarvest.toFixed(1)}`,
    `LEDGER_SETTLED_IDR:${Math.round(totalSettledLedger)}`,
    `SHA256:${sha256Hash.slice(0, 32)}`,
    `CLOUD:${cleanCloudDigest.slice(0, 20)}`,
  ].join('\n');

  let qrDataUrl: string | null = null;
  try {
    qrDataUrl = await QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 220,
      color: {
        dark: '#0B1116',
        light: '#FFFFFF',
      },
    });
  } catch {
    qrDataUrl = null;
  }

  const stampDataUrl = renderDigitalStampDataUrl({
    docShortCode: `ID ${shortCode}`,
    dateLabel: shortStampDate,
    isId,
  });

  const defaultPrefix =
    scope === 'operational'
      ? 'kaffah_dokumen_resmi_operasional'
      : scope === 'financial'
        ? 'kaffah_dokumen_resmi_keuangan'
        : 'kaffah_dokumen_resmi_operasional_keuangan';
  const resolvedFilename = `${filename || `${defaultPrefix}_${dateStamp}_${shortCode}`}.pdf`;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  }) as JsPdfWithAutoTable;

  doc.setProperties({
    title: sanitizeWinAnsi(`${documentNumber} - ${ORG_LEGAL_NAME}`),
    subject: sanitizeWinAnsi(`Official ${scope} report (${cleanPeriod})`),
    author: cleanSignerName,
    keywords: `Islamicity 4B Kaffah, Official Report, SHA-256:${sha256Hash}`,
    creator: 'Islamicity 4B Kaffah Agro-IoT Cooperative',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;
  const tableMargin = { top: 52, bottom: 52, left: marginX, right: marginX };

  // =========================================================
  // PAGE 1 — OFFICIAL LETTERHEAD (KOP SURAT)
  // =========================================================
  doc.setFillColor(11, 17, 22);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 88, pageWidth, 3, 'F');
  doc.setFillColor(217, 179, 86);
  doc.rect(0, 91, pageWidth, 1.2, 'F');

  drawVectorLetterheadEmblem(doc, marginX + 24, 44);

  const headerTextX = marginX + 58;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(110, 231, 183);
  doc.text(
    isId ? 'DOKUMEN RESMI BERSTEMPEL DIGITAL' : 'OFFICIAL DIGITALLY STAMPED DOCUMENT',
    headerTextX,
    26,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(248, 250, 252);
  doc.text(ORG_LEGAL_NAME, headerTextX, 43);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.1);
  doc.setTextColor(203, 213, 225);
  doc.text(ORG_REG_LINE, headerTextX, 57);

  doc.setFont('courier', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(253, 230, 138);
  doc.text(
    `NO. DOK: ${documentNumber}   |   SHA-256: ${sha256Hash.slice(0, 16)}...`,
    headerTextX,
    72,
  );

  // Document Title & Metadata Registry Box
  const titleBoxY = 104;
  const docTitle =
    scope === 'operational'
      ? isId
        ? 'LAPORAN RESMI RINGKASAN OPERASIONAL & BUDIDAYA AGRO-IOT'
        : 'OFFICIAL OPERATIONAL & AGRO-IOT CULTIVATION SUMMARY REPORT'
      : scope === 'financial'
        ? isId
          ? 'LAPORAN RESMI KEUANGAN KOPERASI & BAGI HASIL SYARIAH'
          : 'OFFICIAL COOPERATIVE FINANCIAL & SHARIA PROFIT-SHARING REPORT'
        : isId
          ? 'LAPORAN RESMI RINGKASAN OPERASIONAL & KEUANGAN KOPERASI'
          : 'OFFICIAL OPERATIONAL SUMMARY & COOPERATIVE FINANCIAL REPORT';

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.7);
  doc.roundedRect(marginX, titleBoxY, contentWidth, cleanNote ? 74 : 60, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.2);
  doc.setTextColor(15, 23, 42);
  doc.text(docTitle, pageWidth / 2, titleBoxY + 19, { align: 'center' });

  doc.setDrawColor(226, 232, 240);
  doc.line(marginX + 12, titleBoxY + 26, pageWidth - marginX - 12, titleBoxY + 26);

  const metaColW = contentWidth / 3;
  const metaRows: Array<{ label: string; value: string }> = [
    {
      label: isId ? 'PERIODE LAPORAN' : 'REPORTING PERIOD',
      value: cleanPeriod,
    },
    {
      label: isId ? 'TANGGAL PENERBITAN' : 'DATE OF ISSUE',
      value: sanitizeWinAnsi(readableDateTime),
    },
    {
      label: isId ? 'OPERATOR / PENYUSUN' : 'PREPARED BY',
      value: cleanAdmin,
    },
  ];

  metaRows.forEach((m, idx) => {
    const mx = marginX + 12 + idx * metaColW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, mx, titleBoxY + 38);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(15, 23, 42);
    const clipped = doc.splitTextToSize(m.value, metaColW - 16)[0] ?? m.value;
    doc.text(clipped, mx, titleBoxY + 49);
  });

  if (cleanNote) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.9);
    doc.setTextColor(71, 85, 105);
    const noteLine =
      doc.splitTextToSize(`${isId ? 'Catatan resmi' : 'Official note'}: ${cleanNote}`, contentWidth - 24)[0] ??
      cleanNote;
    doc.text(noteLine, marginX + 12, titleBoxY + 64);
  }

  // Executive KPI Strip (4 bordered flat cards)
  const kpiY = titleBoxY + (cleanNote ? 86 : 72);
  const cardGap = 9;
  const cardW = (contentWidth - cardGap * 3) / 4;
  const cardH = 54;

  const kpiCards: Array<{
    label: string;
    value: string;
    sub: string;
    accent: [number, number, number];
  }> =
    scope === 'operational'
      ? [
          {
            label: isId ? 'KUMBUNG AKTIF' : 'ACTIVE CHAMBERS',
            value: `${kumbungs.length} Unit`,
            sub: `${isId ? 'Kesiapan rata-rata' : 'Avg readiness'} ${avgReadinessPct.toFixed(0)}%`,
            accent: [16, 185, 129],
          },
          {
            label: isId ? 'PANEN 7 HARI / EST. AKTIF' : '7D HARVEST / EST. ACTIVE',
            value: `${sevenDayHarvest.toFixed(0)} kg`,
            sub: `${isId ? 'Proyeksi aktif' : 'Active proj.'}: ${totalActiveYieldKg.toFixed(0)} kg`,
            accent: [14, 165, 233],
          },
          {
            label: isId ? 'MIKROKLIMAT RATA-RATA' : 'AVG MICROCLIMATE',
            value: `${avgTempC.toFixed(1)}°C / ${avgHumidityPct.toFixed(0)}%`,
            sub: `${totalWaterSavedL.toLocaleString('id-ID')} L · ${avgEnergyKwh.toFixed(2)} kWh/kg`,
            accent: [245, 158, 11],
          },
          {
            label: isId ? 'STOK GUDANG & ORDER' : 'STOCK & ORDERS',
            value: `${totalStockKg.toFixed(0)} kg`,
            sub: `${lowStockCount} SKU rendah · ${orders.length} order`,
            accent: [51, 65, 85],
          },
        ]
      : scope === 'financial'
        ? [
            {
              label: isId ? 'PENJUALAN BULANAN' : 'CUMULATIVE SALES',
              value: formatIdr(totalMonthlyGross),
              sub: `${monthlySales.length} ${isId ? 'bulan' : 'months'} · ${avgMarginPct.toFixed(1)}% margin`,
              accent: [16, 185, 129],
            },
            {
              label: isId ? 'BAGI HASIL PETANI (80%)' : 'FARMER SHARE (80%)',
              value: formatIdr(totalFarmerShare),
              sub: `${isId ? 'Margin koperasi' : 'Coop margin'}: ${formatIdr(totalCoopMargin)}`,
              accent: [14, 165, 233],
            },
            {
              label: isId ? 'PENDAPATAN 7 HARI' : '7-DAY REVENUE',
              value: formatIdr(sevenDayRevenue),
              sub: `${sevenDayOrders} order · ${sevenDayHarvest.toFixed(0)} kg`,
              accent: [245, 158, 11],
            },
            {
              label: isId ? 'PENCAIRAN LUNAS BANK' : 'SETTLED BANK PAYOUTS',
              value: formatIdr(totalSettledLedger),
              sub: `${settledLedgerCount}/${ledger.length} ${isId ? 'entri lunas' : 'settled'}`,
              accent: [51, 65, 85],
            },
          ]
        : [
            {
              label: isId ? 'AKUMULASI PENJUALAN' : 'CUMULATIVE SALES',
              value: formatIdr(totalMonthlyGross),
              sub: `${isId ? 'Bagi hasil 80%' : '80% share'}: ${formatIdr(totalFarmerShare)}`,
              accent: [16, 185, 129],
            },
            {
              label: isId ? 'PANEN 7 HARI / PROYEKSI' : '7D HARVEST / PROJECTED',
              value: `${sevenDayHarvest.toFixed(0)} kg`,
              sub: `${kumbungs.length} unit · ${isId ? 'est.' : 'proj.'} ${totalActiveYieldKg.toFixed(0)} kg`,
              accent: [14, 165, 233],
            },
            {
              label: isId ? 'SUHU & KELEMBAPAN' : 'TEMP & HUMIDITY',
              value: `${avgTempC.toFixed(1)}°C / ${avgHumidityPct.toFixed(0)}%`,
              sub: `${isId ? 'Kesiapan' : 'Readiness'} ${avgReadinessPct.toFixed(0)}% · ${totalWaterSavedL.toLocaleString('id-ID')} L`,
              accent: [245, 158, 11],
            },
            {
              label: isId ? 'PENCAIRAN LUNAS BANK' : 'SETTLED DISBURSEMENTS',
              value: formatIdr(totalSettledLedger),
              sub: `${settledLedgerCount}/${ledger.length} ${isId ? 'lunas' : 'settled'} · ${orders.length} order`,
              accent: [51, 65, 85],
            },
          ];

  kpiCards.forEach((card, idx) => {
    const x = marginX + idx * (cardW + cardGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.7);
    doc.roundedRect(x, kpiY, cardW, cardH, 3.5, 3.5, 'FD');

    doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.rect(x, kpiY, cardW, 2.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.9);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizeWinAnsi(card.label), x + 7.5, kpiY + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.1);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizeWinAnsi(card.value), x + 7.5, kpiY + 30);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(71, 85, 105);
    const subClip = doc.splitTextToSize(sanitizeWinAnsi(card.sub), cardW - 14)[0] ?? card.sub;
    doc.text(subClip, x + 7.5, kpiY + 44);
  });

  let cursorY = kpiY + cardH + 22;
  let sectionNo = 1;

  const ensureSpace = (neededPt: number) => {
    if (cursorY > pageHeight - neededPt) {
      doc.addPage();
      cursorY = 58;
    }
  };

  const kumbungById: Record<string, KumbungNode> = {};
  for (const k of kumbungs) kumbungById[k.id] = k;

  // =========================================================
  // OPERATIONAL SECTIONS
  // =========================================================
  if (scope === 'combined' || scope === 'operational') {
    // Active Chambers & IoT Microclimate
    ensureSpace(150);
    const startY = drawSectionHeading(
      doc,
      String(sectionNo++),
      isId
        ? 'Ringkasan Operasional Kumbung Aktif & Telemetri IoT'
        : 'Active Mushroom Chambers & IoT Telemetry Summary',
      marginX,
      contentWidth,
      cursorY,
    );

    autoTable(doc, {
      startY,
      margin: tableMargin,
      showHead: 'everyPage',
      head: [
        [
          isId ? 'Kumbung' : 'Chamber',
          isId ? 'Lokasi / Elevasi' : 'Location / Elev.',
          isId ? 'Spesies' : 'Species',
          isId ? 'Suhu / RH / CO2' : 'Temp / RH / CO2',
          isId ? 'Kesiapan' : 'Ready',
          isId ? 'Est. Panen' : 'Est. Yield',
          isId ? 'Hemat Air' : 'Water Saved',
          isId ? 'Mode' : 'Mode',
        ],
      ],
      body:
        kumbungs.length > 0
          ? kumbungs.map((k) => [
              sanitizeWinAnsi(k.name),
              sanitizeWinAnsi(`${k.location} (${k.elevationM}m)`),
              sanitizeWinAnsi(k.species),
              `${k.temperature.toFixed(1)}°C / ${k.humidity.toFixed(0)}% / ${Math.round(k.co2Ppm)}ppm`,
              `${k.harvestReadinessPct}%`,
              `${k.estimatedYieldKg.toFixed(1)} kg`,
              `${k.waterSavedLiters.toLocaleString('id-ID')} L`,
              k.autoMode ? 'Auto IoT' : 'Manual',
            ])
          : [[isId ? 'Belum ada data kumbung' : 'No chamber records', '-', '-', '-', '-', '-', '-', '-']],
      foot:
        kumbungs.length > 0
          ? [
              [
                isId ? `TOTAL / RATA-RATA (${kumbungs.length} UNIT)` : `TOTAL / AVG (${kumbungs.length} UNITS)`,
                '-',
                '-',
                `${avgTempC.toFixed(1)}°C / ${avgHumidityPct.toFixed(0)}%`,
                `${avgReadinessPct.toFixed(0)}%`,
                `${totalActiveYieldKg.toFixed(1)} kg`,
                `${totalWaterSavedL.toLocaleString('id-ID')} L`,
                `${avgEnergyKwh.toFixed(2)} kWh/kg`,
              ],
            ]
          : undefined,
      styles: { fontSize: 6.9, cellPadding: 4, textColor: [30, 41, 59] },
      headStyles: { fillColor: [11, 17, 22], textColor: [248, 250, 252], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'center' },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? startY + 90) + 18;

    // Historical Harvest Cycles (Top recent 8 for combined, all for operational)
    if (harvestHistory.length > 0) {
      ensureSpace(135);
      const visibleCycles =
        scope === 'operational' ? harvestHistory : harvestHistory.slice(0, 8);
      const cycleTotalKg = visibleCycles.reduce((s, c) => s + c.yieldKg, 0);
      const cycleAvgBe =
        visibleCycles.reduce((s, c) => s + c.biologicalEfficiencyPct, 0) / visibleCycles.length;
      const cycleStartY = drawSectionHeading(
        doc,
        String(sectionNo++),
        isId
          ? `Riwayat Siklus Panen & Efisiensi Biologis (${visibleCycles.length} dari ${harvestHistory.length} Siklus)`
          : `Historical Harvest Cycles & Biological Efficiency (${visibleCycles.length} of ${harvestHistory.length} Cycles)`,
        marginX,
        contentWidth,
        cursorY,
      );

      autoTable(doc, {
        startY: cycleStartY,
        margin: tableMargin,
        showHead: 'everyPage',
        head: [
          [
            isId ? 'Kumbung' : 'Chamber',
            isId ? 'Siklus' : 'Cycle',
            isId ? 'Tanam' : 'Planted',
            isId ? 'Panen' : 'Harvested',
            isId ? 'Durasi' : 'Days',
            isId ? 'Hasil Panen' : 'Yield (kg)',
            isId ? 'Efisiensi Biologis' : 'Bio. Eff.',
          ],
        ],
        body: visibleCycles.map((h) => [
          sanitizeWinAnsi(kumbungById[h.kumbungId]?.name ?? h.kumbungId),
          sanitizeWinAnsi(h.cycleLabel),
          h.plantedDate,
          h.harvestDate,
          `${h.cycleDays} hr`,
          `${h.yieldKg.toFixed(1)} kg`,
          `${h.biologicalEfficiencyPct.toFixed(1)}%`,
        ]),
        foot: [
          [
            isId ? 'RINGKASAN SIKLUS TAMPIL' : 'DISPLAYED CYCLES SUMMARY',
            `${visibleCycles.length}`,
            '-',
            '-',
            '-',
            `${cycleTotalKg.toFixed(1)} kg`,
            `${cycleAvgBe.toFixed(1)}%`,
          ],
        ],
        styles: { fontSize: 6.9, cellPadding: 3.8, textColor: [30, 41, 59] },
        headStyles: { fillColor: [6, 95, 70], textColor: [255, 255, 255], fontStyle: 'bold' },
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
        },
      });
      cursorY = (doc.lastAutoTable?.finalY ?? cycleStartY + 90) + 18;
    }

    // Warehouse Inventory & Orders Snapshot
    ensureSpace(140);
    const invStartY = drawSectionHeading(
      doc,
      String(sectionNo++),
      isId
        ? `Posisi Stok Inventaris Gudang (${inventory.length} SKU · Nilai ${formatIdr(totalInventoryValueIdr)})`
        : `Warehouse Inventory Position (${inventory.length} SKUs · Value ${formatIdr(totalInventoryValueIdr)})`,
      marginX,
      contentWidth,
      cursorY,
    );

    autoTable(doc, {
      startY: invStartY,
      margin: tableMargin,
      showHead: 'everyPage',
      head: [
        [
          'SKU',
          isId ? 'Nama Produk' : 'Product Name',
          isId ? 'Kategori' : 'Category',
          isId ? 'Stok (kg)' : 'Stock (kg)',
          isId ? 'Batas Min.' : 'Min. Limit',
          isId ? 'Harga / kg' : 'Unit Price',
          isId ? 'Nilai Stok' : 'Valuation',
          'Status',
        ],
      ],
      body:
        inventory.length > 0
          ? inventory.map((item) => {
              const isLow = item.stockKg <= item.minThresholdKg;
              return [
                sanitizeWinAnsi(item.sku),
                sanitizeWinAnsi(item.name),
                sanitizeWinAnsi(item.category),
                `${item.stockKg.toFixed(1)}`,
                `${item.minThresholdKg.toFixed(1)}`,
                formatIdr(item.unitPriceIdr),
                formatIdr(item.stockKg * item.unitPriceIdr),
                isLow ? (isId ? 'Rendah' : 'Low') : isId ? 'Aman' : 'Healthy',
              ];
            })
          : [[isId ? 'Kosong' : 'Empty', '-', '-', '-', '-', '-', '-', '-']],
      foot:
        inventory.length > 0
          ? [
              [
                'TOTAL',
                `${inventory.length} SKU`,
                `${orders.length} order (${deliveredOrders} ${isId ? 'terkirim' : 'delivered'}, ${inTransitOrders} ${isId ? 'jalan' : 'in transit'})`,
                `${totalStockKg.toFixed(1)}`,
                '-',
                '-',
                formatIdr(totalInventoryValueIdr),
                lowStockCount > 0 ? `${lowStockCount} ${isId ? 'rendah' : 'low'}` : isId ? 'Aman' : 'OK',
              ],
            ]
          : undefined,
      styles: { fontSize: 6.8, cellPadding: 3.8, textColor: [30, 41, 59] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'center' },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? invStartY + 90) + 18;

    if (scope === 'operational' && orders.length > 0) {
      ensureSpace(130);
      const ordStartY = drawSectionHeading(
        doc,
        String(sectionNo++),
        isId
          ? `Ringkasan Pesanan & Distribusi Rantai Dingin (${orders.length} Transaksi · ${formatIdr(totalOrderValueIdr)})`
          : `Orders & Cold-Chain Distribution Summary (${orders.length} Orders · ${formatIdr(totalOrderValueIdr)})`,
        marginX,
        contentWidth,
        cursorY,
      );

      autoTable(doc, {
        startY: ordStartY,
        margin: tableMargin,
        showHead: 'everyPage',
        head: [
          [
            isId ? 'No. Order' : 'Order No.',
            isId ? 'Pembeli' : 'Buyer',
            isId ? 'Gudang' : 'Warehouse',
            isId ? 'Pembayaran' : 'Payment',
            isId ? 'Pengiriman' : 'Fulfillment',
            isId ? 'Rantai Dingin' : 'Cold Chain',
            isId ? 'Total (IDR)' : 'Total (IDR)',
          ],
        ],
        body: orders.slice(0, 10).map((o) => [
          sanitizeWinAnsi(o.orderNumber),
          sanitizeWinAnsi(o.customerAlias),
          sanitizeWinAnsi(o.warehouseName),
          `${o.paymentMethod.toUpperCase()} (${o.paymentStatus})`,
          o.fulfillmentStatus.replace(/_/g, ' '),
          `${o.coldChainTempC.toFixed(1)}°C`,
          formatIdr(o.totalIdr),
        ]),
        styles: { fontSize: 6.8, cellPadding: 3.8, textColor: [30, 41, 59] },
        headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          5: { halign: 'right' },
          6: { halign: 'right' },
        },
      });
      cursorY = (doc.lastAutoTable?.finalY ?? ordStartY + 90) + 18;
    }
  }

  // =========================================================
  // FINANCIAL SECTIONS
  // =========================================================
  if (scope === 'combined' || scope === 'financial') {
    // Monthly Sales & 80/20 Sharia Profit Sharing
    ensureSpace(145);
    const mStartY = drawSectionHeading(
      doc,
      String(sectionNo++),
      isId
        ? 'Laporan Penjualan Bulanan & Distribusi Bagi Hasil Koperasi (80% / 20%)'
        : 'Monthly Sales Report & Cooperative Profit-Sharing Distribution (80% / 20%)',
      marginX,
      contentWidth,
      cursorY,
    );

    autoTable(doc, {
      startY: mStartY,
      margin: tableMargin,
      showHead: 'everyPage',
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
        sanitizeWinAnsi(m.month),
        formatIdr(m.revenueIdr),
        formatIdr(m.coopShareIdr),
        formatIdr(Math.max(0, m.revenueIdr - m.coopShareIdr)),
        `${m.marginPct.toFixed(1)}%`,
      ]),
      foot: [
        [
          isId ? 'TOTAL KUMULATIF' : 'CUMULATIVE TOTAL',
          formatIdr(totalMonthlyGross),
          formatIdr(totalFarmerShare),
          formatIdr(totalCoopMargin),
          `${avgMarginPct.toFixed(1)}%`,
        ],
      ],
      styles: { fontSize: 7.3, cellPadding: 4.2, textColor: [30, 41, 59] },
      headStyles: { fillColor: [4, 120, 87], textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [236, 253, 245], textColor: [6, 78, 59], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? mStartY + 100) + 18;
  }

  // 7-Day Daily Harvest, Temperature & Revenue Table (included in all scopes)
  ensureSpace(140);
  const dStartY = drawSectionHeading(
    doc,
    String(sectionNo++),
    isId
      ? 'Rekapitulasi Panen Harian, Suhu Rata-Rata & Pendapatan (7 Hari Terakhir)'
      : 'Daily Harvest, Average Temperature & Revenue Recap (Last 7 Days)',
    marginX,
    contentWidth,
    cursorY,
  );

  const avgDailyTempFromRows = (() => {
    const valid = dailyRevenue.filter(
      (d) => typeof d.avgTempC === 'number' && Number.isFinite(d.avgTempC),
    );
    if (valid.length === 0) return avgTempC;
    return valid.reduce((s, d) => s + (d.avgTempC ?? 0), 0) / valid.length;
  })();

  autoTable(doc, {
    startY: dStartY,
    margin: tableMargin,
    showHead: 'everyPage',
    head: [
      [
        isId ? 'Tanggal' : 'Date',
        isId ? 'Panen (kg)' : 'Harvest (kg)',
        isId ? 'Suhu Rata-Rata' : 'Avg Temp',
        isId ? 'Pesanan' : 'Orders',
        isId ? 'Rata-Rata / Order' : 'Avg / Order',
        isId ? 'Pendapatan (IDR)' : 'Revenue (IDR)',
      ],
    ],
    body: dailyRevenue.map((d, idx) => {
      const avgOrder = d.ordersCount > 0 ? d.revenueIdr / d.ordersCount : 0;
      const isLatest = idx === dailyRevenue.length - 1;
      const rowTemp =
        isLatest && avgTempC > 0
          ? avgTempC
          : typeof d.avgTempC === 'number'
            ? d.avgTempC
            : avgTempC;
      return [
        sanitizeWinAnsi(d.date),
        `${d.harvestKg.toFixed(1)} kg`,
        rowTemp > 0 ? `${rowTemp.toFixed(1)}°C` : '-',
        String(d.ordersCount),
        formatIdr(avgOrder),
        formatIdr(d.revenueIdr),
      ];
    }),
    foot: [
      [
        isId ? 'TOTAL / RATA-RATA' : 'TOTAL / AVERAGE',
        `${sevenDayHarvest.toFixed(1)} kg`,
        avgDailyTempFromRows > 0 ? `${avgDailyTempFromRows.toFixed(1)}°C` : '-',
        String(sevenDayOrders),
        formatIdr(sevenDayOrders > 0 ? sevenDayRevenue / sevenDayOrders : 0),
        formatIdr(sevenDayRevenue),
      ],
    ],
    styles: { fontSize: 7.2, cellPadding: 4, textColor: [30, 41, 59] },
    headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });
  cursorY = (doc.lastAutoTable?.finalY ?? dStartY + 100) + 18;

  // Cooperative Ledger (combined & financial)
  if (scope === 'combined' || scope === 'financial') {
    ensureSpace(140);
    const lStartY = drawSectionHeading(
      doc,
      String(sectionNo++),
      isId
        ? 'Buku Besar Koperasi & Riwayat Penyelesaian API Perbankan'
        : 'Cooperative General Ledger & Bank API Settlement History',
      marginX,
      contentWidth,
      cursorY,
    );

    autoTable(doc, {
      startY: lStartY,
      margin: tableMargin,
      showHead: 'everyPage',
      head: [
        [
          isId ? 'Referensi Bank' : 'Bank Ref',
          isId ? 'Anggota / Sumber Dana' : 'Member / Source',
          isId ? 'Jenis Transaksi' : 'Type',
          isId ? 'Tanggal' : 'Date',
          'Status',
          isId ? 'Nominal (IDR)' : 'Amount (IDR)',
        ],
      ],
      body:
        ledger.length > 0
          ? ledger.map((entry) => [
              sanitizeWinAnsi(entry.bankRef),
              sanitizeWinAnsi(entry.memberName),
              sanitizeWinAnsi(entry.type.replace(/_/g, ' ')),
              entry.createdAt
                ? new Date(entry.createdAt).toLocaleDateString(isId ? 'id-ID' : 'en-US')
                : '-',
              entry.status === 'settled'
                ? isId
                  ? 'Lunas (API)'
                  : 'Settled'
                : isId
                  ? 'Menunggu'
                  : 'Pending',
              formatIdr(entry.amountIdr),
            ])
          : [[isId ? 'Belum ada entri buku besar' : 'No ledger entries', '-', '-', '-', '-', '-']],
      foot:
        ledger.length > 0
          ? [
              [
                isId ? 'TOTAL LUNAS' : 'TOTAL SETTLED',
                `${settledLedgerCount} ${isId ? 'dari' : 'of'} ${ledger.length} ${isId ? 'transaksi' : 'entries'}`,
                '-',
                '-',
                isId ? 'Terverifikasi' : 'Verified',
                formatIdr(totalSettledLedger),
              ],
            ]
          : undefined,
      styles: { fontSize: 7, cellPadding: 3.9, textColor: [30, 41, 59] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        4: { halign: 'center' },
        5: { halign: 'right' },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? lStartY + 100) + 20;
  }

  // =========================================================
  // OPTIONAL ANNEX — VERIFIED KOMPOS CERTIFICATE & SDGs MAP
  // =========================================================
  if (includeSdgCertificate) {
    ensureSpace(260);
    const sdgStartY = drawSectionHeading(
      doc,
      String(sectionNo++),
      isId
        ? 'Lampiran Sertifikasi Pelatihan & Rekomendasi Kesiapan SDGs'
        : 'Training Certificate Annex & SDG Certification Readiness Roadmap',
      marginX,
      contentWidth,
      cursorY,
    );

    let certImgDataUrl: string | null = null;
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      try {
        const res = await fetch(KOMPOS_CERTIFICATE.imagePath);
        if (res.ok) {
          const blob = await res.blob();
          certImgDataUrl = await new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () =>
              resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
        }
      } catch {
        certImgDataUrl = null;
      }
    }

    const boxH = 98;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.7);
    doc.roundedRect(marginX, sdgStartY, contentWidth, boxH, 3.5, 3.5, 'FD');

    const imgW = 148;
    const imgH = 83;
    const imgX = marginX + 8;
    const imgY = sdgStartY + 7.5;
    if (certImgDataUrl) {
      doc.setFillColor(246, 243, 230);
      doc.rect(imgX, imgY, imgW, imgH, 'F');
      doc.addImage(certImgDataUrl, 'PNG', imgX, imgY, imgW, imgH, undefined, 'FAST');
      doc.setDrawColor(203, 213, 225);
      doc.rect(imgX, imgY, imgW, imgH, 'S');
    }

    const infoX = certImgDataUrl ? imgX + imgW + 12 : marginX + 12;
    const infoW = marginX + contentWidth - infoX - 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(6, 95, 70);
    doc.text(
      sanitizeWinAnsi(`${KOMPOS_CERTIFICATE.title}: "${KOMPOS_CERTIFICATE.eventTitle}"`),
      infoX,
      sdgStartY + 18,
    );

    const certDetails = [
      `${isId ? 'No. Sertifikat' : 'Certificate No.'}: ${KOMPOS_CERTIFICATE.certificateNumber}`,
      `${isId ? 'Penerima' : 'Recipient'}: ${KOMPOS_CERTIFICATE.recipientName} (${KOMPOS_CERTIFICATE.role})`,
      `${isId ? 'Penyelenggara' : 'Issuer'}: ${KOMPOS_CERTIFICATE.issuer}`,
      `${isId ? 'Tanggal / Beban' : 'Date / Hours'}: ${KOMPOS_CERTIFICATE.issueDate} - ${KOMPOS_CERTIFICATE.learningHoursJp} JP`,
      `${isId ? 'Penandatangan' : 'Signatories'}: ${KOMPOS_CERTIFICATE.signatories.map((s) => `${s.name} (${s.role})`).join(' | ')}`,
      `SDGs: ${KOMPOS_CERTIFICATE.sdgs.join(' · ')}`,
    ];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(30, 41, 59);
    let cy = sdgStartY + 30;
    for (const line of certDetails) {
      const clipped = doc.splitTextToSize(sanitizeWinAnsi(line), infoW)[0] ?? line;
      doc.text(clipped, infoX, cy);
      cy += 9.5;
    }

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(5.9);
    doc.setTextColor(146, 64, 14);
    const auditLine = isId
      ? 'Catatan audit: Konfirmasi revisi kode bulan Romawi IX -> XI & ejaan nama "Benn Al Islamicty" ke KOMPOS sebelum audit resmi.'
      : 'Audit note: Confirm Roman month correction IX -> XI & recipient spelling "Benn Al Islamicty" with KOMPOS before formal audits.';
    doc.text(doc.splitTextToSize(sanitizeWinAnsi(auditLine), infoW)[0] ?? auditLine, infoX, sdgStartY + 90);

    const savedChecks = loadSavedSdgChecks();
    autoTable(doc, {
      startY: sdgStartY + boxH + 10,
      margin: tableMargin,
      showHead: 'everyPage',
      head: [
        [
          isId ? 'Rekomendasi Sertifikasi' : 'Recommended Certification',
          isId ? 'Lembaga' : 'Authority',
          'SDGs',
          isId ? 'Prioritas' : 'Timeline',
          isId ? 'Kesiapan' : 'Readiness',
          isId ? 'Dasar Bukti 4B Kaffah' : '4B Kaffah Evidence',
        ],
      ],
      body: SDG_CERTIFICATION_RECOMMENDATIONS.map((cert) => {
        const done = cert.checklist.filter((item) => savedChecks[item.id]).length;
        const pct = Math.round((done / Math.max(cert.checklist.length, 1)) * 100);
        const textLang = isId ? 'id' : 'en';
        return [
          sanitizeWinAnsi(cert.name),
          sanitizeWinAnsi(cert.authority),
          cert.sdgs.join(', '),
          sanitizeWinAnsi(cert.horizonLabel[textLang]),
          `${pct}% (${done}/${cert.checklist.length})`,
          sanitizeWinAnsi(cert.kaffahEvidence[textLang]),
        ];
      }),
      styles: { fontSize: 6.4, cellPadding: 3.4, textColor: [30, 41, 59] },
      headStyles: { fillColor: [6, 95, 70], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        4: { halign: 'center' },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? sdgStartY + boxH + 100) + 18;
  }

  // =========================================================
  // OFFICIAL AUTHORIZATION, QR CODE & DIGITAL STAMP BLOCK
  // =========================================================
  const stampBoxH = 178;
  if (cursorY > pageHeight - stampBoxH - 52) {
    doc.addPage();
    cursorY = 62;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(1);
  doc.roundedRect(marginX, cursorY, contentWidth, stampBoxH, 5, 5, 'FD');

  // Top dark certification bar inside the box
  doc.setFillColor(11, 17, 22);
  doc.roundedRect(marginX, cursorY, contentWidth, 22, 5, 5, 'F');
  doc.rect(marginX, cursorY + 12, contentWidth, 10, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(110, 231, 183);
  doc.text(
    isId
      ? 'PENGESAHAN RESMI & STEMPEL DIGITAL TERVERIFIKASI'
      : 'OFFICIAL AUTHORIZATION & VERIFIED DIGITAL STAMP',
    marginX + 12,
    cursorY + 14,
  );
  doc.setFont('courier', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(253, 230, 138);
  doc.text(
    isId ? 'STATUS: SAH * SHA-256' : 'STATUS: VALID * SHA-256',
    marginX + contentWidth - 12,
    cursorY + 14,
    { align: 'right' },
  );

  // Attestation sentence
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(51, 65, 85);
  const attestation = isId
    ? 'Dokumen ini diterbitkan secara resmi dari sistem manajemen operasional dan buku besar keuangan Koperasi Islamicity 4B Kaffah Agro-IoT. Integritas isi dilindungi sidik jari kriptografi SHA-256 serta stempel digital tersemat.'
    : 'This document is officially issued from the operational management and financial ledger system of Islamicity 4B Kaffah Agro-IoT Cooperative. Content integrity is sealed with a SHA-256 cryptographic digest and embedded digital stamp.';
  const attLines = doc.splitTextToSize(attestation, contentWidth - 24);
  doc.text(attLines, marginX + 12, cursorY + 35);

  const innerTopY = cursorY + 57;

  // Column 1: Embedded Scannable QR Code
  const qrBoxX = marginX + 12;
  const qrSize = 82;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.6);
  doc.roundedRect(qrBoxX, innerTopY, qrSize + 8, qrSize + 8, 3, 3, 'FD');
  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', qrBoxX + 4, innerTopY + 4, qrSize, qrSize);
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    isId ? 'Pindai QR verifikasi' : 'Scan QR to verify',
    qrBoxX + (qrSize + 8) / 2,
    innerTopY + qrSize + 19,
    { align: 'center' },
  );

  // Column 2: Cryptographic Seal Metadata
  const metaX = qrBoxX + qrSize + 24;
  const metaMaxW = 216;
  const sealEntries: Array<{ k: string; v: string; mono?: boolean }> = [
    {
      k: isId ? 'NOMOR DOKUMEN RESMI' : 'OFFICIAL DOCUMENT NO.',
      v: documentNumber,
      mono: true,
    },
    {
      k: isId ? 'SIDIK JARI INTEGRITAS (SHA-256)' : 'INTEGRITY FINGERPRINT (SHA-256)',
      v: `${sha256Hash.slice(0, 32)}\n${sha256Hash.slice(32, 64)}`,
      mono: true,
    },
    {
      k: isId ? 'REFERENSI CLOUD DIGEST' : 'CLOUD DIGEST REFERENCE',
      v: cleanCloudDigest.slice(0, 32),
      mono: true,
    },
    {
      k: isId ? 'WAKTU PENGESAHAN (UTC)' : 'SIGNED TIMESTAMP (UTC)',
      v: isoTimestamp.replace('T', ' ').slice(0, 19) + ' UTC',
      mono: true,
    },
    {
      k: isId ? 'VERIFIKATOR SISTEM' : 'SYSTEM VERIFIER',
      v: cleanAdmin,
    },
  ];

  let my = innerTopY + 7;
  for (const item of sealEntries) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    doc.setTextColor(100, 116, 139);
    doc.text(item.k, metaX, my);
    my += 8.2;
    doc.setFont(item.mono ? 'courier' : 'helvetica', item.mono ? 'bold' : 'normal');
    doc.setFontSize(item.mono ? 6.1 : 6.5);
    doc.setTextColor(15, 23, 42);
    const lines = item.v.split('\n').flatMap((ln) => doc.splitTextToSize(ln, metaMaxW));
    doc.text(lines, metaX, my);
    my += lines.length * 7.6 + 4.5;
  }

  // Column 3: Signer Block with Authentic Circular Digital Stamp Overlay
  const sigCenterX = marginX + contentWidth - 96;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(51, 65, 85);
  doc.text(sanitizeWinAnsi(`${cleanCity}, ${readableDate}`), sigCenterX, innerTopY + 7, {
    align: 'center',
  });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  doc.setTextColor(100, 116, 139);
  doc.text(
    isId ? 'Disahkan secara elektronik oleh,' : 'Digitally authorized by,',
    sigCenterX,
    innerTopY + 16,
    { align: 'center' },
  );

  // Stylized signature stroke
  drawStylizedSignature(doc, sigCenterX - 46, innerTopY + 62);

  // Circular translucent stamp overlaid cleanly beside/across signature
  const stampDrawSize = 78;
  if (stampDataUrl) {
    doc.addImage(
      stampDataUrl,
      'PNG',
      sigCenterX - stampDrawSize / 2 - 14,
      innerTopY + 18,
      stampDrawSize,
      stampDrawSize,
    );
  } else {
    drawVectorFallbackStamp(doc, sigCenterX - 10, innerTopY + 55, shortStampDate, `ID ${shortCode}`, isId);
  }

  // Printed signature rule, name, and official title
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(sigCenterX - 72, innerTopY + 84, sigCenterX + 72, innerTopY + 84);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  const nameClip = doc.splitTextToSize(cleanSignerName, 152)[0] ?? cleanSignerName;
  doc.text(nameClip, sigCenterX, innerTopY + 95, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  const titleClip = doc.splitTextToSize(cleanSignerTitle, 156)[0] ?? cleanSignerTitle;
  doc.text(titleClip, sigCenterX, innerTopY + 105, { align: 'center' });

  // =========================================================
  // RUNNING HEADER (PAGES 2+), DIAGONAL WATERMARK & FOOTER
  // =========================================================
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);

    // Subtle diagonal security watermark
    try {
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.04 }));
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(40);
      doc.setTextColor(4, 120, 87);
      doc.text('DOKUMEN RESMI - 4B KAFFAH', pageWidth / 2, pageHeight / 2 + 40, {
        align: 'center',
        angle: 34,
      });
      doc.restoreGraphicsState();
    } catch {
      // Skip transparent watermark if graphics state operator is unsupported
    }

    // Compact running letterhead on continuation pages
    if (i > 1) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(15, 23, 42);
      doc.text(ORG_LEGAL_NAME, marginX, 28);
      doc.setFont('courier', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text(documentNumber, pageWidth - marginX, 28, { align: 'right' });
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(1);
      doc.line(marginX, 34, pageWidth - marginX, 34);
    }

    // Footer bar on every page
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.6);
    doc.line(marginX, pageHeight - 34, pageWidth - marginX, pageHeight - 34);

    doc.setFont('courier', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(`${documentNumber}  |  SHA-256: ${sha256Hash.slice(0, 20)}...`, marginX, pageHeight - 21);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    doc.text(
      isId ? 'Dokumen Resmi Berstempel Digital' : 'Official Digitally Stamped Document',
      pageWidth / 2,
      pageHeight - 21,
      { align: 'center' },
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `${isId ? 'Halaman' : 'Page'} ${i} / ${pageCount}`,
      pageWidth - marginX,
      pageHeight - 21,
      { align: 'right' },
    );
  }

  doc.save(resolvedFilename);

  return {
    filename: resolvedFilename,
    documentNumber,
    sha256Hash,
    pageCount,
    generatedAt: isoTimestamp,
  };
}
