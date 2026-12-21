import type {
  DailyHarvestSession,
  KumbungNode,
  ParsedHarvestDraft,
  WarehouseItem,
} from '../types/platform';

const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatIsoToShortDate(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  if (!match) return dateIso;
  const idx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  return `${match[3]} ${ID_MONTHS_SHORT[idx]}`;
}

export function findMatchingFreshSku(
  kumbung: KumbungNode | undefined,
  inventory: WarehouseItem[],
): WarehouseItem | undefined {
  if (!kumbung) return inventory.find((item) => item.category === 'Fresh Mushroom');
  const speciesLower = kumbung.species.toLowerCase();
  const suffix = kumbung.id.slice(-2);

  const byKeyword = inventory.find((item) => {
    if (item.category !== 'Fresh Mushroom') return false;
    const nameLower = item.name.toLowerCase();
    if (speciesLower.includes('tiram') && nameLower.includes('tiram')) return true;
    if (speciesLower.includes('shiitake') && nameLower.includes('shiitake')) return true;
    if (speciesLower.includes('kuping') && nameLower.includes('kuping')) return true;
    if (speciesLower.includes('merang') && nameLower.includes('merang')) return true;
    return false;
  });

  if (byKeyword) return byKeyword;

  return (
    inventory.find((item) => item.category === 'Fresh Mushroom' && item.id.endsWith(suffix)) ??
    inventory.find((item) => item.category === 'Fresh Mushroom')
  );
}

export function computeHarvestMetrics(params: {
  gradeAKg: number;
  gradeBKg: number;
  rejectKg: number;
  unitPriceIdr: number;
  gradeBFactor: number;
  baglogCount?: number;
}) {
  const gradeAKg = Math.max(0, Number.isFinite(params.gradeAKg) ? params.gradeAKg : 0);
  const gradeBKg = Math.max(0, Number.isFinite(params.gradeBKg) ? params.gradeBKg : 0);
  const rejectKg = Math.max(0, Number.isFinite(params.rejectKg) ? params.rejectKg : 0);
  const unitPriceIdr = Math.max(0, Number.isFinite(params.unitPriceIdr) ? params.unitPriceIdr : 0);
  const gradeBFactor = Math.max(0.4, Math.min(1, params.gradeBFactor));

  const grossKg = Number((gradeAKg + gradeBKg + rejectKg).toFixed(2));
  const netSellableKg = Number((gradeAKg + gradeBKg).toFixed(2));
  const gradeAPct = grossKg > 0 ? (gradeAKg / grossKg) * 100 : 0;
  const gradeBPct = grossKg > 0 ? (gradeBKg / grossKg) * 100 : 0;
  const rejectPct = grossKg > 0 ? (rejectKg / grossKg) * 100 : 0;

  const totalValueIdr = Math.round(
    gradeAKg * unitPriceIdr + gradeBKg * unitPriceIdr * gradeBFactor,
  );
  const farmerShareIdr = Math.round(totalValueIdr * 0.8);
  const coopMarginIdr = totalValueIdr - farmerShareIdr;

  const qualityScore =
    grossKg > 0
      ? Math.max(20, Math.min(100, Math.round(62 + gradeAPct * 0.38 - rejectPct * 1.35)))
      : 0;

  const biologicalEfficiencyPct =
    params.baglogCount && params.baglogCount > 0 && grossKg > 0
      ? Number(((grossKg / Math.max(params.baglogCount * 0.4, 1)) * 100).toFixed(1))
      : undefined;

  return {
    grossKg,
    netSellableKg,
    gradeAPct,
    gradeBPct,
    rejectPct,
    totalValueIdr,
    farmerShareIdr,
    coopMarginIdr,
    qualityScore,
    biologicalEfficiencyPct,
  };
}

function parseLocalizedNumber(raw: string): number {
  const normalized = raw.replace(/\./g, '').replace(',', '.');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Deterministic instant local parser for Indonesian/English operator harvest notes.
 * Example: "Al-Falah 01 pagi panen 48,5 kg, grade A 40, B 6.5, afkir 2, harga 24rb, 150 baglog"
 */
export function parseHarvestNoteLocal(
  rawText: string,
  kumbungs: KumbungNode[],
): ParsedHarvestDraft {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const draft: ParsedHarvestDraft = { source: 'local' };
  let hits = 0;

  // 1. Match chamber / species
  for (const node of kumbungs) {
    const tokens = [
      node.id.toLowerCase(),
      node.name.toLowerCase(),
      node.name.toLowerCase().replace(/^kumbung\s+/, ''),
      ...node.name
        .toLowerCase()
        .replace(/^kumbung\s+/, '')
        .split(/\s+/)
        .filter((w) => w.length >= 4),
    ];
    if (tokens.some((tok) => lower.includes(tok))) {
      draft.kumbungId = node.id;
      hits += 1;
      break;
    }
  }
  if (!draft.kumbungId) {
    if (lower.includes('tiram')) draft.kumbungId = kumbungs.find((k) => k.species.toLowerCase().includes('tiram'))?.id;
    else if (lower.includes('shiitake')) draft.kumbungId = kumbungs.find((k) => k.species.toLowerCase().includes('shiitake'))?.id;
    else if (lower.includes('kuping')) draft.kumbungId = kumbungs.find((k) => k.species.toLowerCase().includes('kuping'))?.id;
    else if (lower.includes('merang')) draft.kumbungId = kumbungs.find((k) => k.species.toLowerCase().includes('merang'))?.id;
    if (draft.kumbungId) hits += 1;
  }

  // 2. Match session
  const sessions: DailyHarvestSession[] = ['subuh', 'pagi', 'siang', 'sore'];
  for (const s of sessions) {
    if (lower.includes(s)) {
      draft.session = s;
      hits += 1;
      break;
    }
  }

  // 3. Match Grade A, Grade B, Reject / Afkir / Sortir
  const gradeAMatch = /(?:grade\s*a|super|kualitas\s*a|\ba\b)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?/i.exec(text);
  if (gradeAMatch) {
    draft.gradeAKg = parseLocalizedNumber(gradeAMatch[1]);
    hits += 1;
  }
  const gradeBMatch = /(?:grade\s*b|\bb\b)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?/i.exec(text);
  if (gradeBMatch) {
    draft.gradeBKg = parseLocalizedNumber(gradeBMatch[1]);
    hits += 1;
  }
  const rejectMatch = /(?:afkir|sortir|reject|rusak|busuk|buang)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?/i.exec(text);
  if (rejectMatch) {
    draft.rejectKg = parseLocalizedNumber(rejectMatch[1]);
    hits += 1;
  }

  // 4. Match gross total weight
  const grossMatch =
    /(?:panen|total|berat|bruto|harvest)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)/i.exec(text) ??
    /(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)/i.exec(text);
  if (grossMatch) {
    const val = parseLocalizedNumber(grossMatch[1]);
    if (val > 0) {
      draft.grossKg = val;
      hits += 1;
    }
  }

  // Derive missing Grade A from gross if only reject/B were specified
  if (draft.grossKg && draft.gradeAKg === undefined) {
    const bVal = draft.gradeBKg ?? 0;
    const rVal = draft.rejectKg ?? Math.max(0, Number((draft.grossKg * 0.04).toFixed(1)));
    const aVal = Math.max(0, Number((draft.grossKg - bVal - rVal).toFixed(2)));
    draft.gradeAKg = aVal;
    draft.gradeBKg = bVal;
    draft.rejectKg = rVal;
  }

  // 5. Match unit price ("harga 24rb", "24000", "24.000", "rp 25k")
  const priceMatch = /(?:harga|rp\.?|price)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)?/i.exec(text);
  if (priceMatch) {
    let val = Number(priceMatch[1].replace(/\./g, '').replace(',', '.'));
    if (priceMatch[2] || (val > 0 && val < 500)) {
      val *= 1000;
    }
    if (val >= 1000 && val <= 1_000_000) {
      draft.unitPriceIdr = Math.round(val);
      hits += 1;
    }
  }

  // 6. Match baglog count
  const baglogMatch = /(\d{2,5})\s*(?:baglog|log|kantong)/i.exec(text);
  if (baglogMatch) {
    draft.baglogCount = Number(baglogMatch[1]);
    hits += 1;
  }

  // 7. Match temperature
  const tempMatch = /(?:suhu|temp)\s*[:=]?\s*(\d{2}(?:[.,]\d)?)\s*°?c?/i.exec(text);
  if (tempMatch) {
    const val = parseLocalizedNumber(tempMatch[1]);
    if (val >= 10 && val <= 45) {
      draft.avgTempC = val;
      hits += 1;
    }
  }

  draft.notes = text.slice(0, 200);
  draft.confidence = Math.min(96, Math.round(35 + hits * 14));
  return draft;
}
