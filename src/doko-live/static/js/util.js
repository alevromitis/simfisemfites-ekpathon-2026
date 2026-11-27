// Small shared helpers. Everything that touches the DOM builds nodes with textContent,
// never innerHTML with outside data, so nothing from an API can inject markup.

/** h('a', {href:'#/', class:'x', on:{click:fn}}, 'text', child, [more]) */
export function h(tag, attrs, ...kids) {
  const el = tag === 'svg' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag)
                                              : document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'on') { for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn); }
      else if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'value' && 'value' in el) el.value = v;
      else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'hidden') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  // Styled lists use list-style:none; Safari/VoiceOver then drops list semantics unless role="list" is explicit.
  if ((tag === 'ul' || tag === 'ol') && attrs?.class && !attrs.role) el.setAttribute('role', 'list');
  append(el, kids);
  return el;
}
export function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false || k === '') continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
/** Visually hidden text that screen readers still read. */
export const sr = text => h('span', { class: 'sr-only' }, text);
/** Decorative icon (emoji) hidden from assistive tech. */
export const icon = ch => h('span', { class: 'ico', 'aria-hidden': 'true' }, ch);

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

// ------------------------------------------------------------ text & names
export const stripAccents = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');

// Latin letters that look Greek. ΟΑΣΑ data mixes them (e.g. "ΓΚΥΖH" ends in a Latin H),
// and people type "X95" with a Latin X for "Χ95".
const LAT2GR = { A: 'Α', B: 'Β', E: 'Ε', H: 'Η', I: 'Ι', K: 'Κ', M: 'Μ', N: 'Ν', O: 'Ο', P: 'Ρ', T: 'Τ', X: 'Χ', Y: 'Υ', Z: 'Ζ' };
/** Normalises a line number for comparison: "x95" → "Χ95", "a1" → "Α1". */
export const normLineId = s => stripAccents(s).toUpperCase().trim().replace(/[ABEHIKMNOPTXYZ]/g, c => LAT2GR[c]);

const GR2LAT = { Α: 'A', Β: 'V', Γ: 'G', Δ: 'D', Ε: 'E', Ζ: 'Z', Η: 'I', Θ: 'Q', Ι: 'I', Κ: 'K', Λ: 'L', Μ: 'M', Ν: 'N',
  Ξ: 'KS', Ο: 'O', Π: 'P', Ρ: 'R', Σ: 'S', Τ: 'T', Υ: 'I', Φ: 'F', Χ: 'X', Ψ: 'PS', Ω: 'O' };
/**
 * A loose "sounds like" key so "Syntagma", "Sintagma" and "Σύνταγμα" all match.
 * Greek and Greeklish both become the same simplified Latin spelling.
 */
export function searchKey(s) {
  let x = stripAccents(s).toUpperCase().replace(/ς/g, 'Σ');
  x = x.replace(/ΑΥ/g, 'AV').replace(/ΕΥ/g, 'EV').replace(/ΟΥ/g, 'U').replace(/ΕΙ|ΟΙ|ΥΙ/g, 'I').replace(/ΑΙ/g, 'E')
       .replace(/ΜΠ/g, 'B').replace(/ΝΤ/g, 'D').replace(/ΓΚ|ΓΓ/g, 'G');
  x = x.replace(/[Α-Ω]/g, c => GR2LAT[c] ?? c);
  x = x.replace(/OU/g, 'U').replace(/TH/g, 'Q').replace(/CH/g, 'X').replace(/PH/g, 'F').replace(/MP/g, 'B').replace(/NT/g, 'D')
       .replace(/GK|GG/g, 'G').replace(/A[UF]/g, 'AV').replace(/E[UF]/g, 'EV').replace(/EI|OI|YI/g, 'I').replace(/AI/g, 'E')
       .replace(/[YH]/g, 'I').replace(/W/g, 'O').replace(/C/g, 'K').replace(/B/g, 'V');
  x = x.replace(/[^A-Z0-9]/g, '').replace(/(.)\1+/g, '$1');
  return x;
}

const ACRONYMS = new Set(['ΟΑΚΑ', 'ΚΑΤ', 'ΗΣΑΠ', 'ΤΕΙ', 'ΑΤΕΙ', 'ΕΜΠ', 'ΙΚΑ', 'ΟΤΕ', 'ΔΕΗ', 'ΚΤΕΛ', 'ΣΕΦ', 'ΕΚΠΑ', 'ΑΣΟΕΕ', 'ΟΣΕ', 'ΟΣΥ',
  'ΟΑΣΑ', 'ΣΤΑΣΥ', 'ΕΟΤ', 'ΚΑΠΗ', 'ΠΑΔΑ', 'ΕΚΑΒ', 'ΚΕΠ', 'ΕΛΤΑ', 'ΕΣΥ', 'ΤΕΕ', 'ΒΙΠΕ', 'ΒΙΟΠΑ', 'ΕΡΤ', 'ΝΑΤΟ', 'ΟΛΠ', 'ΗΠΑ', 'ΑΕΚ',
  'ΠΑΟ', 'ΟΣΦΠ', 'ΔΕΘ', 'ΕΑΤ', 'ΕΒΕ', 'ΚΑΑΥ', 'ΟΑΕΔ', 'ΔΥΠΑ', 'ΕΦΚΑ', 'ΙΚΕΑ', 'ΕΛ', 'ΥΠΑ', 'ΣΚΑΪ', 'ΑΜΕΑ', 'ΑΜΕΑ', 'ΕΘΕΛ', 'ΚΘΒΕ',
  'ΠΕΙ', 'ΣΣΑΣ', 'ΑΑΔΕ', 'ΙΑΣΩ', 'ΚΑΑ', 'ΓΝΑ', 'ΓΝΠ', 'ΕΕΣ', 'ΤΡΑΜ', 'EXPRESS', 'KTEL', 'OAKA', 'KAT', 'ISAP', 'OTE', 'TEI', 'EMP', 'IKA']);
const isGreek = s => /[Ͱ-Ͽ]/.test(s);

/**
 * ΟΑΣΑ writes every name in capitals ("ΠΑΝΕΠΙΣΤΗΜΙΟΥΠΟΛΗ - ΣΤ. ΕΥΑΓΓΕΛΙΣΜΟΣ", "PANEPISTIMIOUPOLI").
 * mode 'auto': Greek as written (correct Greek capitals), Latin transliterations in normal case.
 * mode 'normal': everything in normal case (easier for some readers, but Greek loses its accents).
 * mode 'caps': everything exactly as ΟΑΣΑ writes it. Known acronyms always stay in capitals.
 */
export function niceName(s, mode = 'auto') {
  s = String(s ?? '').trim();
  if (!s) return '';
  // Fix Latin look-alike letters inside Greek words only ("ΓΚΥΖH" → "ΓΚΥΖΗ"); fully Latin words such as EXPRESS stay.
  s = s.replace(/\p{L}+/gu, w => (isGreek(w) ? w.replace(/[ABEHIKMNOPTXYZ]/g, c => LAT2GR[c]) : w));
  if (mode === 'caps') return s;
  // Greek capitals carry no accents; lower-casing them gives unaccented (misspelt) Greek,
  // so by default Greek stays as on the stop signs and only Latin transliterations change case.
  if (mode === 'auto' && isGreek(s)) return s;
  return s.split(/([\s\-–—/().,«»"“”']+)/).map(w => {
    if (!w || /^[\s\-–—/().,«»"“”']+$/.test(w)) return w;
    if (ACRONYMS.has(w) || /\d/.test(w)) return w;
    if (w !== w.toUpperCase()) return w; // already mixed case, leave it
    const lower = w.toLocaleLowerCase(isGreek(w) ? 'el' : 'en');
    return lower.charAt(0).toLocaleUpperCase(isGreek(w) ? 'el' : 'en') + lower.slice(1);
  }).join('');
}

/** "ΠΕΙΡΑΙΑΣ - ΣΥΝΤΑΓΜΑ [22:00-06:00]" → {from:'ΠΕΙΡΑΙΑΣ', to:'ΣΥΝΤΑΓΜΑ', note:'22:00-06:00'} */
export function splitRoute(descr) {
  let s = String(descr ?? '');
  let note = '';
  const m = s.match(/\[([^\]]+)\]/);
  if (m) { note = m[1].trim(); s = s.replace(m[0], ''); }
  const paren = s.match(/\(([^)]+)\)\s*$/);
  if (paren && !note) { note = paren[1].trim(); s = s.replace(paren[0], ''); }
  const parts = s.split(/\s+[-–]\s+|\s*-\s+|\s+-\s*/).map(x => x.trim()).filter(Boolean);
  return { from: parts[0] || s.trim(), to: parts.length > 1 ? parts[parts.length - 1] : '', note };
}

/** Natural order for line numbers: 021, 040, 1, 10, 10Β … Α1, Β1 … Χ95 */
export function lineSort(a, b) {
  const pa = String(a).match(/^(\D*)(\d*)(.*)$/), pb = String(b).match(/^(\D*)(\d*)(.*)$/);
  if (pa[1] !== pb[1]) return pa[1] === '' ? -1 : pb[1] === '' ? 1 : pa[1].localeCompare(pb[1], 'el');
  const na = pa[2] === '' ? -1 : parseInt(pa[2], 10), nb = pb[2] === '' ? -1 : parseInt(pb[2], 10);
  if (na !== nb) return na - nb;
  if (pa[2].length !== pb[2].length) return pb[2].length - pa[2].length; // "021" before "21"
  return pa[3].localeCompare(pb[3], 'el');
}

// ------------------------------------------------------------ geography
const R = 6371000;
const rad = d => d * Math.PI / 180;
export function distance(lat1, lng1, lat2, lng2) {
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
export function bearing(lat1, lng1, lat2, lng2) {
  const y = Math.sin(rad(lng2 - lng1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lng2 - lng1));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

/**
 * Prepares a polyline [[lat,lng],...] for projection: cumulative distance in metres at each vertex.
 */
export function prepareLine(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + distance(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]));
  return { points, cum, length: cum[cum.length - 1] || 0 };
}
/** Nearest point on the polyline: {along: metres from the start, off: metres away from the line}. */
export function project(line, lat, lng, minAlong = -Infinity) {
  const { points, cum } = line;
  if (points.length < 2) return { along: 0, off: points.length ? distance(lat, lng, points[0][0], points[0][1]) : Infinity };
  const kx = Math.cos(rad(lat)) * 111320, ky = 110540; // metres per degree here: good enough within a city
  let best = { along: 0, off: Infinity };
  for (let i = 0; i < points.length - 1; i++) {
    const [aLat, aLng] = points[i], [bLat, bLng] = points[i + 1];
    const ax = aLng * kx, ay = aLat * ky, bx = bLng * kx, by = bLat * ky, px = lng * kx, py = lat * ky;
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const qx = ax + t * dx, qy = ay + t * dy;
    const off = Math.hypot(px - qx, py - qy);
    const along = cum[i] + t * (cum[i + 1] - cum[i]);
    if (along < minAlong - 30) continue;
    if (off < best.off) best = { along, off };
  }
  return best;
}

// ------------------------------------------------------------ time (always Athens time)
const TZ = 'Europe/Athens';
const partsFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
/** Athens wall-clock time minus UTC, in ms. */
export function athensOffset(at = Date.now()) {
  const p = Object.fromEntries(partsFmt.formatToParts(at).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at / 1000) * 1000;
}
/** "2026-11-27 23:43:03.000" (Athens local time, as ΟΑΣΑ sends it) → epoch ms */
export function parseAthens(str) {
  const m = /(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(String(str ?? ''));
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - athensOffset();
}
/** Minutes since midnight, Athens time. */
export function athensMinutes(at = Date.now()) {
  const p = Object.fromEntries(partsFmt.formatToParts(at).map(x => [x.type, x.value]));
  return +p.hour * 60 + +p.minute;
}
export function athensDay(at = Date.now()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' }).format(at); // Mon..Sun
}
export const fmtClock = (ms, withSeconds = false) => new Intl.DateTimeFormat('el-GR', { timeZone: TZ, hour: '2-digit',
  minute: '2-digit', second: withSeconds ? '2-digit' : undefined, hourCycle: 'h23' }).format(ms);
export const fmtDate = (ms, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'el-GR', { timeZone: TZ,
  weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
export const hhmm = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function fmtNumber(n, lang, digits = 0) {
  return new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'el-GR', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}

/**
 * Which line numbers does an announcement mention? Pure numbers count only right after the word
 * "γραμμή"/"line" (so dates and street numbers are not mistaken for lines); letter+number codes
 * such as Χ26 or Α10 count anywhere. byNorm: Map(normLineId → {id}).
 */
export function linesInText(text, byNorm) {
  const found = new Set();
  const src = String(text ?? '');
  let ctx = 0;
  for (const m of src.matchAll(/[\p{L}\p{N}]+/gu)) {
    const tok = m[0];
    const low = stripAccents(tok).toLowerCase();
    if (/^(γραμμ|λεωφορειογραμμ|line)/.test(low)) { ctx = 3; continue; }
    const before = src[m.index - 1] || '', after = src[m.index + tok.length] || '';
    const inDateOrTime = /[/:.]/.test(before) || /[/:]/.test(after) || (after === '.' && /\d/.test(src[m.index + tok.length + 1] || ''));
    const norm = normLineId(tok);
    const numeric = /^\d{1,3}[Α-Ω]?$/.test(norm), lettered = /^[Α-Ω]{1,2}\d{1,3}[Α-Ω]?$/.test(norm);
    if (!inDateOrTime && (numeric || lettered) && byNorm.has(norm) && (ctx > 0 || lettered)) {
      found.add(byNorm.get(norm).id);
      ctx = 2; // a list such as "040, 049 και 550" may follow
      continue;
    }
    if (ctx > 0 && !/^(και|and|or|ή|τις|των|τη|την|της|του|οι|αρ|no|nos)$/.test(low)) ctx--;
  }
  return [...found];
}

// ------------------------------------------------------------ misc
export function uid() { return Math.random().toString(36).slice(2, 10); }
export function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
export const sleep = ms => new Promise(r => setTimeout(r, ms));
