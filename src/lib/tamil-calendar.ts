/**
 * Tamil calendar (panchangam basics) worked out from the sun and moon positions. No data tables, no network.
 *  - Tamil month + day: the month starts on the day the sun enters the next sidereal sign BEFORE sunset (after sunset → next day).
 *  - Tithi / nakshatra: taken at sunrise (06:00 IST), the way a printed panchangam names the day.
 * Accuracy: sun ±0.01°, moon ±0.1° → a tithi boundary can be off by about 15 minutes. Days whose tithi changes within
 * ~30 minutes of sunrise can differ from a printed panchangam, so muhurtham days are marked by the owner, never guessed.
 */
export type Lang = "en" | "ta";

const RAD = Math.PI / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;

/** Julian day for a UTC instant. */
const jd = (ms: number) => ms / 86400000 + 2440587.5;
const centuries = (ms: number) => (jd(ms) - 2451545.0) / 36525;

/** Tropical (apparent) longitude of the sun, degrees. */
function sunTropical(T: number) {
  const L0 = 280.46646 + 36000.76983 * T;
  const M = (357.52911 + 35999.05029 * T) * RAD;
  const C = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * RAD;
  return norm(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
}

/** Tropical longitude of the moon (main terms of Meeus ch. 47), degrees. */
function moonTropical(T: number) {
  const Lp = 218.3164477 + 481267.88123421 * T;
  const D = (297.8501921 + 445267.1114034 * T) * RAD;
  const M = (357.5291092 + 35999.0502909 * T) * RAD;
  const Mp = (134.9633964 + 477198.8675055 * T) * RAD;
  const F = (93.272095 + 483202.0175233 * T) * RAD;
  const s = (x: number) => Math.sin(x);
  const d =
    6.288774 * s(Mp) + 1.274027 * s(2 * D - Mp) + 0.658314 * s(2 * D) + 0.213618 * s(2 * Mp) - 0.185116 * s(M) -
    0.114332 * s(2 * F) + 0.058793 * s(2 * D - 2 * Mp) + 0.057066 * s(2 * D - M - Mp) + 0.053322 * s(2 * D + Mp) +
    0.045758 * s(2 * D - M) - 0.040923 * s(M - Mp) - 0.03472 * s(D) - 0.030383 * s(M + Mp) + 0.015327 * s(2 * D - 2 * F);
  return norm(Lp + d);
}

/** Lahiri ayanamsa (the value Indian panchangams use), degrees. */
const ayanamsa = (T: number) => 23.85306 + 1.39688 * T;

const IST = 5.5 * 3600000;
/** UTC milliseconds of a given IST clock time on a yyyy-mm-dd date. */
const at = (date: string, hh: number, mm = 0) => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hh, mm) - IST;
};

export const TAMIL_MONTHS = ["சித்திரை", "வைகாசி", "ஆனி", "ஆடி", "ஆவணி", "புரட்டாசி", "ஐப்பசி", "கார்த்திகை", "மார்கழி", "தை", "மாசி", "பங்குனி"];
export const TAMIL_MONTHS_EN = ["Chithirai", "Vaikasi", "Aani", "Aadi", "Aavani", "Purattasi", "Aippasi", "Karthigai", "Margazhi", "Thai", "Maasi", "Panguni"];
const TITHI_TA = ["பிரதமை", "துவிதியை", "திருதியை", "சதுர்த்தி", "பஞ்சமி", "சஷ்டி", "சப்தமி", "அஷ்டமி", "நவமி", "தசமி", "ஏகாதசி", "துவாதசி", "திரயோதசி", "சதுர்த்தசி"];
const TITHI_EN = ["Prathamai", "Dwitiyai", "Tritiyai", "Chathurthi", "Panchami", "Shashti", "Sapthami", "Ashtami", "Navami", "Dasami", "Ekadashi", "Dwadashi", "Thrayodashi", "Chathurdashi"];
export const NAKSHATRA_TA = ["அசுவினி", "பரணி", "கார்த்திகை", "ரோகிணி", "மிருகசீரிடம்", "திருவாதிரை", "புனர்பூசம்", "பூசம்", "ஆயில்யம்", "மகம்", "பூரம்", "உத்திரம்", "அஸ்தம்", "சித்திரை", "சுவாதி", "விசாகம்", "அனுஷம்", "கேட்டை", "மூலம்", "பூராடம்", "உத்திராடம்", "திருவோணம்", "அவிட்டம்", "சதயம்", "பூரட்டாதி", "உத்திரட்டாதி", "ரேவதி"];
export const NAKSHATRA_EN = ["Ashwini", "Bharani", "Karthigai", "Rohini", "Mrigashirsha", "Thiruvathirai", "Punarpoosam", "Poosam", "Ayilyam", "Magam", "Pooram", "Uthiram", "Hastham", "Chithirai", "Swathi", "Visakam", "Anusham", "Kettai", "Moolam", "Pooradam", "Uthiradam", "Thiruvonam", "Avittam", "Sathayam", "Poorattathi", "Uthirattathi", "Revathi"];

const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Sidereal sun sign index 0..11 (Mesha = 0 = Chithirai) at an instant. */
function sunSign(ms: number) {
  const T = centuries(ms);
  return Math.floor(norm(sunTropical(T) - ayanamsa(T)) / 30);
}

export interface TamilDay {
  /** 0..11, 0 = Chithirai */
  month: number;
  /** 1..31 */
  day: number;
  /** 1..30; 15 = Pournami, 30 = Amavasai */
  tithi: number;
  paksha: "shukla" | "krishna";
  /** 0..26 */
  nakshatra: number;
  kind?: "pournami" | "amavasai";
  /** Fixed festivals that follow from the Tamil date alone. */
  festival?: "tamilNewYear" | "pongal" | "aadiPerukku";
}

const cache = new Map<string, TamilDay>();

/** Tithi (1..30) at sunrise (06:00 IST) of a civil day. */
const tithiAtSunrise = (date: string) => {
  const T = centuries(at(date, 6));
  return Math.floor(norm(moonTropical(T) - sunTropical(T)) / 12) + 1;
};

/** Everything about one civil day (yyyy-mm-dd, India time). */
export function tamilDay(date: string): TamilDay {
  const hit = cache.get(date);
  if (hit) return hit;

  // Tamil month and day: sign of the sun at sunset (18:00). Walk back to the first day of this sign.
  const sign = sunSign(at(date, 18));
  let start = date;
  for (let i = 0; i < 32; i++) {
    const prev = addDays(start, -1);
    if (sunSign(at(prev, 18)) !== sign) break;
    start = prev;
  }
  const day = Math.round((Date.parse(date) - Date.parse(start)) / 86400000) + 1;

  // Tithi and nakshatra at sunrise (06:00 IST)
  const t = at(date, 6);
  const T = centuries(t);
  const sun = sunTropical(T);
  const moon = moonTropical(T);
  const tithi = Math.floor(norm(moon - sun) / 12) + 1;
  const nakshatra = Math.floor(norm(moon - ayanamsa(T)) / (360 / 27));

  const r: TamilDay = { month: sign, day, tithi, paksha: tithi <= 15 ? "shukla" : "krishna", nakshatra };
  // A long tithi can touch two sunrises; the day it fills completely (the first one) is the Pournami / Amavasai day.
  const again = (tithi === 15 || tithi === 30) && tithiAtSunrise(addDays(date, -1)) === tithi;
  if (!again && tithi === 15) r.kind = "pournami";
  else if (!again && tithi === 30) r.kind = "amavasai";
  if (sign === 0 && day === 1) r.festival = "tamilNewYear";
  else if (sign === 9 && day === 1) r.festival = "pongal";
  else if (sign === 3 && day === 18) r.festival = "aadiPerukku";
  cache.set(date, r);
  return r;
}

export const tithiName = (n: number, lang: Lang) => {
  if (n === 15) return lang === "ta" ? "பௌர்ணமி" : "Pournami";
  if (n === 30) return lang === "ta" ? "அமாவாசை" : "Amavasai";
  const i = (n - 1) % 15;
  return (lang === "ta" ? TITHI_TA : TITHI_EN)[i];
};
export const pakshaName = (p: "shukla" | "krishna", lang: Lang) =>
  lang === "ta" ? (p === "shukla" ? "வளர்பிறை" : "தேய்பிறை") : p === "shukla" ? "Waxing" : "Waning";
export const festivalName = (f: NonNullable<TamilDay["festival"]>, lang: Lang) =>
  ({ tamilNewYear: ["தமிழ் புத்தாண்டு", "Tamil New Year"], pongal: ["தைப் பொங்கல்", "Thai Pongal"], aadiPerukku: ["ஆடிப்பெருக்கு", "Aadi Perukku"] }[f][lang === "ta" ? 0 : 1]);

/** "கார்த்திகை 12" / "Karthigai 12" */
export const tamilDateLabel = (date: string, lang: Lang) => {
  const d = tamilDay(date);
  return `${(lang === "ta" ? TAMIL_MONTHS : TAMIL_MONTHS_EN)[d.month]} ${d.day}`;
};
