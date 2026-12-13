export const MEDENINE_COORDS = {
  lat: 33.3549,
  lon: 10.5055,
  timezoneOffsetHours: 1, // Africa/Tunis (CET, UTC+1, no DST)
  timeZoneId: 'Africa/Tunis',
} as const;

export interface SolarTimes {
  sunrise: string; // HH:MM
  sunset: string; // HH:MM
  solarNoon: string; // HH:MM
  sunriseMinutes: number;
  sunsetMinutes: number;
  solarNoonMinutes: number;
  daylightMinutes: number;
  nightMinutes: number;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function getDayOfYear(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / 86_400_000);
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function solarParamsForGamma(gamma: number) {
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  return { eqTime, decl };
}

function computeEventMinutes(
  dayOfYear: number,
  daysInYear: number,
  hourLocalApprox: number,
  event: 'sunrise' | 'sunset' | 'noon'
): number {
  const { lat, lon, timezoneOffsetHours } = MEDENINE_COORDS;
  const gamma = ((2 * Math.PI) / daysInYear) * (dayOfYear - 1 + (hourLocalApprox - 12) / 24);
  const { eqTime, decl } = solarParamsForGamma(gamma);
  const solarNoonMin = 720 - 4 * lon - eqTime + timezoneOffsetHours * 60;

  if (event === 'noon') {
    return solarNoonMin;
  }

  const latRad = lat * DEG_TO_RAD;
  const zenithRad = 90.833 * DEG_TO_RAD; // Standard refraction + solar disc radius
  const cosHa =
    Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(decl)) -
    Math.tan(latRad) * Math.tan(decl);
  const clampedCosHa = Math.max(-1, Math.min(1, cosHa));
  const haDeg = Math.acos(clampedCosHa) * RAD_TO_DEG;

  return event === 'sunrise' ? solarNoonMin - 4 * haDeg : solarNoonMin + 4 * haDeg;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatDurationArabic(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return `${hours} س ${String(mins).padStart(2, '0')} د`;
}

export function getMedenineSolarTimes(year: number, month: number, day: number): SolarTimes {
  const doy = getDayOfYear(year, month, day);
  const daysInYear = isLeapYear(year) ? 366 : 365;

  // Two-pass refinement for higher accuracy
  const noonFirst = computeEventMinutes(doy, daysInYear, 12, 'noon');
  const solarNoonMinutes = computeEventMinutes(doy, daysInYear, noonFirst / 60, 'noon');

  const sunriseFirst = computeEventMinutes(doy, daysInYear, 6, 'sunrise');
  const sunriseMinutes = computeEventMinutes(doy, daysInYear, sunriseFirst / 60, 'sunrise');

  const sunsetFirst = computeEventMinutes(doy, daysInYear, 18, 'sunset');
  const sunsetMinutes = computeEventMinutes(doy, daysInYear, sunsetFirst / 60, 'sunset');

  const daylightMinutes = Math.round(sunsetMinutes) - Math.round(sunriseMinutes);
  const nightMinutes = 1440 - daylightMinutes;

  return {
    sunrise: formatMinutesToHHMM(sunriseMinutes),
    sunset: formatMinutesToHHMM(sunsetMinutes),
    solarNoon: formatMinutesToHHMM(solarNoonMinutes),
    sunriseMinutes: Math.round(sunriseMinutes),
    sunsetMinutes: Math.round(sunsetMinutes),
    solarNoonMinutes: Math.round(solarNoonMinutes),
    daylightMinutes,
    nightMinutes,
  };
}

export function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function getTunisNowParts(): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  totalSecondsSinceMidnight: number;
} {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: MEDENINE_COORDS.timeZoneId,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const rawHour = get('hour');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = get('minute');
  const second = get('second');

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    totalSecondsSinceMidnight: hour * 3600 + minute * 60 + second,
  };
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

export function getArabicWeekday(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return ARABIC_WEEKDAYS[d.getUTCDay()] ?? '';
}

export function getHijriDateArabic(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    try {
      return new Intl.DateTimeFormat('ar-TN-u-ca-islamic-nu-latn', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(d);
    } catch {
      return '';
    }
  }
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() + 1 !== month ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function addDaysToDate(
  year: number,
  month: number,
  day: number,
  deltaDays: number
): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays, 12, 0, 0));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}
