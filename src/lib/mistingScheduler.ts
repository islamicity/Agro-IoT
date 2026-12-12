import type {
  KumbungNode,
  Language,
  MistingScheduleConfig,
  PrayerCalculationMethod,
  PrayerName,
} from '../types/platform';

export interface GeoReference {
  label: string;
  lat: number;
  lng: number;
  elevationM: number;
}

export interface ZoneClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  totalMinutes: number;
  dateKey: string;
  formattedTime: string;
  formattedDate: string;
}

export interface ScheduledMistingSlot {
  id: string;
  label: string;
  prayer?: PrayerName;
  baseTime?: string;
  offsetMinutes?: number;
  triggerTime: string;
  triggerMinutes: number;
  durationSeconds: number;
  enabled: boolean;
  state: 'disabled' | 'past' | 'next' | 'upcoming';
}

export const PRAYER_ORDER: PrayerName[] = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];

export const PRAYER_LABELS: Record<Language, Record<PrayerName, string>> = {
  id: {
    subuh: 'Subuh',
    dzuhur: 'Dzuhur',
    ashar: 'Ashar',
    maghrib: 'Maghrib',
    isya: 'Isya',
  },
  en: {
    subuh: 'Fajr',
    dzuhur: 'Dhuhr',
    ashar: 'Asr',
    maghrib: 'Maghrib',
    isya: 'Isha',
  },
  ar: {
    subuh: 'الفجر',
    dzuhur: 'الظهر',
    ashar: 'العصر',
    maghrib: 'المغرب',
    isya: 'العشاء',
  },
};

export const TIMEZONE_LABELS: Record<number, string> = {
  7: 'WIB',
  8: 'WITA',
  9: 'WIT',
};

export const DEFAULT_MISTING_SCHEDULE: MistingScheduleConfig = {
  enabled: true,
  mode: 'prayer',
  targetKumbungIds: [],
  method: 'kemenag',
  timezoneOffsetHours: 7,
  prayerSlots: [
    { prayer: 'subuh', enabled: true, offsetMinutes: 10, durationSeconds: 90 },
    { prayer: 'dzuhur', enabled: true, offsetMinutes: 15, durationSeconds: 150 },
    { prayer: 'ashar', enabled: true, offsetMinutes: 10, durationSeconds: 120 },
    { prayer: 'maghrib', enabled: true, offsetMinutes: 10, durationSeconds: 90 },
    { prayer: 'isya', enabled: false, offsetMinutes: 0, durationSeconds: 60 },
  ],
  intervalHours: 3,
  intervalStartTime: '05:00',
  intervalEndTime: '20:00',
  intervalDurationSeconds: 120,
  skipIfHumidityAbovePct: 90,
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function dsin(deg: number): number {
  return Math.sin(deg * DEG2RAD);
}
function dcos(deg: number): number {
  return Math.cos(deg * DEG2RAD);
}
function dtan(deg: number): number {
  return Math.tan(deg * DEG2RAD);
}
function darcsin(x: number): number {
  return Math.asin(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}
function darccos(x: number): number {
  return Math.acos(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}
function darctan2(y: number, x: number): number {
  return Math.atan2(y, x) * RAD2DEG;
}
function darccot(x: number): number {
  return Math.atan(1 / x) * RAD2DEG;
}
function fixAngle(angle: number): number {
  const res = angle % 360;
  return res < 0 ? res + 360 : res;
}
function fixHour(hour: number): number {
  const res = hour % 24;
  return res < 0 ? res + 24 : res;
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

function sunPosition(jd: number): { declination: number; equation: number } {
  const d = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const l = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * d;
  const ra = darctan2(dcos(e) * dsin(l), dcos(l)) / 15;
  const declination = darcsin(dsin(e) * dsin(l));
  const equation = q / 15 - fixHour(ra);
  return { declination, equation };
}

function hourAngleOffset(angleDeg: number, lat: number, decl: number): number {
  const numerator = -dsin(angleDeg) - dsin(lat) * dsin(decl);
  const denominator = dcos(lat) * dcos(decl);
  if (Math.abs(denominator) < 1e-6) return 0;
  return darccos(numerator / denominator) / 15;
}

function pad2(n: number): string {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0');
}

export function formatMinutesAsHHMM(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function parseHHMMToMinutes(value: string, fallback: number): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallback;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return fallback;
  }
  return h * 60 + m;
}

export function getClockPartsInZone(date: Date, timezoneOffsetHours: number): ZoneClockParts {
  const shifted = new Date(date.getTime() + timezoneOffsetHours * 3600_000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const dateKey = `${year}-${pad2(month)}-${pad2(day)}`;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    totalMinutes: hour * 60 + minute,
    dateKey,
    formattedTime: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    formattedDate: `${pad2(day)}/${pad2(month)}/${year}`,
  };
}

export function resolveScheduleGeoReference(
  kumbungs: KumbungNode[],
  targetKumbungIds: string[],
  lang: Language,
): GeoReference {
  const pool =
    targetKumbungIds.length > 0
      ? kumbungs.filter((k) => targetKumbungIds.includes(k.id))
      : kumbungs;

  if (pool.length === 0) {
    return {
      label: 'Bogor, Jawa Barat',
      lat: -6.6497,
      lng: 106.8235,
      elevationM: 420,
    };
  }

  const lat = pool.reduce((s, k) => s + k.lat, 0) / pool.length;
  const lng = pool.reduce((s, k) => s + k.lng, 0) / pool.length;
  const elevationM = Math.round(pool.reduce((s, k) => s + k.elevationM, 0) / pool.length);

  if (pool.length === 1) {
    return {
      label: `${pool[0].name} · ${pool[0].location.split('·')[0].trim()}`,
      lat,
      lng,
      elevationM,
    };
  }

  const allLabel =
    lang === 'id'
      ? `Rata-rata ${pool.length} kumbung`
      : lang === 'ar'
        ? `متوسط ${pool.length} غرف`
        : `Avg of ${pool.length} chambers`;

  return { label: allLabel, lat, lng, elevationM };
}

/**
 * Computes local daily Islamic prayer times in minutes since midnight for the
 * given civil calendar date and geographic coordinates.
 * Defaults to Kemenag RI standard (Fajr 20°, Isha 18°, Shafi'i Asr = 1, +2m ihtiyat).
 */
export function computePrayerTimesMinutes(params: {
  year: number;
  month: number;
  day: number;
  lat: number;
  lng: number;
  elevationM: number;
  timezoneOffsetHours: number;
  method: PrayerCalculationMethod;
}): Record<PrayerName, number> {
  const { year, month, day, lat, lng, elevationM, timezoneOffsetHours, method } = params;
  const baseJd = julianDate(year, month, day) - lng / 360;

  const fajrAngle = method === 'kemenag' ? 20 : method === 'umm_alqura' ? 18.5 : 18;
  const ishaAngle = method === 'kemenag' ? 18 : 17;
  const ihtiyatMin = method === 'kemenag' ? 2 : 0;
  const sunDip = 0.833 + 0.0347 * Math.sqrt(Math.max(0, elevationM));

  const transitAt = (dayFraction: number) => {
    const pos = sunPosition(baseJd + dayFraction);
    return {
      decl: pos.declination,
      midDay: fixHour(12 - pos.equation) + timezoneOffsetHours - lng / 15,
    };
  };

  const fajrPos = transitAt(5 / 24);
  const dhuhrPos = transitAt(12 / 24);
  const asrPos = transitAt(13 / 24);
  const maghribPos = transitAt(18 / 24);
  const ishaPos = transitAt(18 / 24);

  const subuhHours = fajrPos.midDay - hourAngleOffset(fajrAngle, lat, fajrPos.decl);
  const dzuhurHours = dhuhrPos.midDay;
  const asrAngle = -darccot(1 + dtan(Math.abs(lat - asrPos.decl)));
  const asharHours = asrPos.midDay + hourAngleOffset(asrAngle, lat, asrPos.decl);
  const maghribHours = maghribPos.midDay + hourAngleOffset(sunDip, lat, maghribPos.decl);
  const ishaHours =
    method === 'umm_alqura'
      ? maghribHours + 1.5
      : ishaPos.midDay + hourAngleOffset(ishaAngle, lat, ishaPos.decl);

  return {
    subuh: Math.round(subuhHours * 60 + ihtiyatMin),
    dzuhur: Math.round(dzuhurHours * 60 + ihtiyatMin),
    ashar: Math.round(asharHours * 60 + ihtiyatMin),
    maghrib: Math.round(maghribHours * 60 + ihtiyatMin),
    isya: Math.round(ishaHours * 60 + ihtiyatMin),
  };
}

export function buildDailyMistingTimeline(params: {
  config: MistingScheduleConfig;
  now: Date;
  geo: GeoReference;
  lang: Language;
}): {
  clock: ZoneClockParts;
  prayerBaseTimes: Record<PrayerName, string>;
  slots: ScheduledMistingSlot[];
  nextSlot: ScheduledMistingSlot | null;
  secondsUntilNext: number | null;
  totalDailyDurationSeconds: number;
  enabledSlotCount: number;
} {
  const { config, now, geo, lang } = params;
  const clock = getClockPartsInZone(now, config.timezoneOffsetHours);
  const prayerMinutes = computePrayerTimesMinutes({
    year: clock.year,
    month: clock.month,
    day: clock.day,
    lat: geo.lat,
    lng: geo.lng,
    elevationM: geo.elevationM,
    timezoneOffsetHours: config.timezoneOffsetHours,
    method: config.method,
  });

  const prayerBaseTimes: Record<PrayerName, string> = {
    subuh: formatMinutesAsHHMM(prayerMinutes.subuh),
    dzuhur: formatMinutesAsHHMM(prayerMinutes.dzuhur),
    ashar: formatMinutesAsHHMM(prayerMinutes.ashar),
    maghrib: formatMinutesAsHHMM(prayerMinutes.maghrib),
    isya: formatMinutesAsHHMM(prayerMinutes.isya),
  };

  const labels = PRAYER_LABELS[lang] ?? PRAYER_LABELS.id;
  const rawSlots: Omit<ScheduledMistingSlot, 'state'>[] = [];

  if (config.mode === 'prayer') {
    const slotMap = new Map(config.prayerSlots.map((s) => [s.prayer, s]));
    for (const prayer of PRAYER_ORDER) {
      const cfg = slotMap.get(prayer) ?? {
        prayer,
        enabled: false,
        offsetMinutes: 0,
        durationSeconds: 90,
      };
      const baseMin = prayerMinutes[prayer];
      const clampedOffset = Math.max(-60, Math.min(90, Math.round(cfg.offsetMinutes)));
      const triggerMinutes = ((baseMin + clampedOffset) % 1440 + 1440) % 1440;
      const offsetTag =
        clampedOffset === 0
          ? ''
          : clampedOffset > 0
            ? ` (+${clampedOffset}m)`
            : ` (${clampedOffset}m)`;
      rawSlots.push({
        id: `prayer-${prayer}`,
        label: `${labels[prayer]}${offsetTag}`,
        prayer,
        baseTime: formatMinutesAsHHMM(baseMin),
        offsetMinutes: clampedOffset,
        triggerTime: formatMinutesAsHHMM(triggerMinutes),
        triggerMinutes,
        durationSeconds: Math.max(15, Math.min(600, Math.round(cfg.durationSeconds))),
        enabled: cfg.enabled,
      });
    }
  } else {
    const startMin = parseHHMMToMinutes(config.intervalStartTime, 5 * 60);
    const endMin = Math.max(startMin, parseHHMMToMinutes(config.intervalEndTime, 20 * 60));
    const stepMin = Math.max(30, Math.min(720, Math.round(config.intervalHours * 60)));
    const durationSeconds = Math.max(15, Math.min(600, Math.round(config.intervalDurationSeconds)));

    let cursor = startMin;
    let index = 1;
    while (cursor <= endMin && index <= 24) {
      const hhmm = formatMinutesAsHHMM(cursor);
      rawSlots.push({
        id: `interval-${hhmm}`,
        label:
          lang === 'id'
            ? `Siklus #${index} · ${hhmm}`
            : lang === 'ar'
              ? `الدورة #${index} · ${hhmm}`
              : `Cycle #${index} · ${hhmm}`,
        triggerTime: hhmm,
        triggerMinutes: cursor,
        durationSeconds,
        enabled: true,
      });
      cursor += stepMin;
      index += 1;
    }
  }

  const nowSeconds = clock.hour * 3600 + clock.minute * 60 + clock.second;
  const enabledSlots = rawSlots
    .filter((s) => s.enabled)
    .sort((a, b) => a.triggerMinutes - b.triggerMinutes);

  let nextId: string | null = null;
  let secondsUntilNext: number | null = null;

  if (enabledSlots.length > 0) {
    const upcomingToday = enabledSlots.find((s) => s.triggerMinutes * 60 > nowSeconds);
    if (upcomingToday) {
      nextId = upcomingToday.id;
      secondsUntilNext = upcomingToday.triggerMinutes * 60 - nowSeconds;
    } else {
      const firstTomorrow = enabledSlots[0];
      nextId = firstTomorrow.id;
      secondsUntilNext = 24 * 3600 - nowSeconds + firstTomorrow.triggerMinutes * 60;
    }
  }

  const slots: ScheduledMistingSlot[] = rawSlots.map((slot) => {
    if (!slot.enabled) {
      return { ...slot, state: 'disabled' };
    }
    if (slot.id === nextId && config.enabled) {
      return { ...slot, state: 'next' };
    }
    if (slot.triggerMinutes * 60 <= nowSeconds) {
      return { ...slot, state: 'past' };
    }
    return { ...slot, state: 'upcoming' };
  });

  const nextSlot = nextId ? slots.find((s) => s.id === nextId) ?? null : null;
  const totalDailyDurationSeconds = enabledSlots.reduce((sum, s) => sum + s.durationSeconds, 0);

  return {
    clock,
    prayerBaseTimes,
    slots,
    nextSlot,
    secondsUntilNext,
    totalDailyDurationSeconds,
    enabledSlotCount: enabledSlots.length,
  };
}

export function formatDurationCompact(seconds: number, lang: Language): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (lang === 'id') {
    if (mins === 0) return `${secs} dtk`;
    return secs === 0 ? `${mins} mnt` : `${mins}m ${secs}d`;
  }
  if (lang === 'ar') {
    if (mins === 0) return `${secs} ث`;
    return secs === 0 ? `${mins} د` : `${mins}د ${secs}ث`;
  }
  if (mins === 0) return `${secs}s`;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}

export function formatCountdownClock(seconds: number, lang: Language): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (lang === 'id') {
    return h > 0 ? `${h}j ${pad2(m)}m ${pad2(s)}d` : `${m}m ${pad2(s)}d`;
  }
  if (lang === 'ar') {
    return h > 0 ? `${h}س ${pad2(m)}د ${pad2(s)}ث` : `${m}د ${pad2(s)}ث`;
  }
  return h > 0 ? `${h}h ${pad2(m)}m ${pad2(s)}s` : `${m}m ${pad2(s)}s`;
}
