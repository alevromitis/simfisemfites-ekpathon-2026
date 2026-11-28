// Offline Athens metro data and route finder: no DOM, no network, so it works underground.
// Stations are listed in order along each line. per = rough average minutes between stations
// (an estimate, derived from published end-to-end journey times; verify before relying on it).
const parse = s => s.split(';').map(x => x.split('|'));
export const L = {
  M1: { c: '#1B8A3E', name: { en: 'Green', el: 'Πράσινη' }, per: 2.1, st: parse(
    'Πειραιάς|Piraeus;Φάληρο|Faliro;Μοσχάτο|Moschato;Καλλιθέα|Kallithea;Ταύρος|Tavros;Πετράλωνα|Petralona;Θησείο|Thissio;Μοναστηράκι|Monastiraki;Ομόνοια|Omonia;Βικτώρια|Victoria;Αττική|Attiki;Άγιος Νικόλαος|Agios Nikolaos;Κάτω Πατήσια|Kato Patissia;Άγιος Ελευθέριος|Agios Eleftherios;Άνω Πατήσια|Ano Patissia;Περισσός|Perissos;Πευκάκια|Pefkakia;Νέα Ιωνία|Nea Ionia;Ηράκλειο|Irakleio;Ειρήνη|Eirini;Νερατζιώτισσα|Neratziotissa;Μαρούσι|Marousi;ΚΑΤ|KAT;Κηφισιά|Kifisia') },
  M2: { c: '#C62828', name: { en: 'Red', el: 'Κόκκινη' }, per: 1.9, st: parse(
    'Ανθούπολη|Anthoupoli;Περιστέρι|Peristeri;Άγιος Αντώνιος|Agios Antonios;Σεπόλια|Sepolia;Αττική|Attiki;Σταθμός Λαρίσης|Larissa Station;Μεταξουργείο|Metaxourgeio;Ομόνοια|Omonia;Πανεπιστήμιο|Panepistimio;Σύνταγμα|Syntagma;Ακρόπολη|Akropoli;Συγγρού–Φιξ|Syngrou–Fix;Νέος Κόσμος|Neos Kosmos;Άγιος Ιωάννης|Agios Ioannis;Δάφνη|Dafni;Άγιος Δημήτριος|Agios Dimitrios;Ηλιούπολη|Ilioupoli;Άλιμος|Alimos;Αργυρούπολη|Argyroupoli;Ελληνικό|Elliniko') },
  M3: { c: '#1565C0', name: { en: 'Blue', el: 'Μπλε' }, per: 2.2, st: parse(
    'Δημοτικό Θέατρο|Dimotiko Theatro;Πειραιάς|Piraeus;Μανιάτικα|Maniatika;Νίκαια|Nikaia;Κορυδαλλός|Korydallos;Αγία Βαρβάρα|Agia Varvara;Αγία Μαρίνα|Agia Marina;Αιγάλεω|Egaleo;Ελαιώνας|Eleonas;Κεραμεικός|Kerameikos;Μοναστηράκι|Monastiraki;Σύνταγμα|Syntagma;Ευαγγελισμός|Evangelismos;Μέγαρο Μουσικής|Megaro Mousikis;Αμπελόκηποι|Ampelokipoi;Πανόρμου|Panormou;Κατεχάκη|Katehaki;Εθνική Άμυνα|Ethniki Amyna;Χολαργός|Holargos;Νομισματοκοπείο|Nomismatokopeio;Αγία Παρασκευή|Agia Paraskevi;Χαλάνδρι|Halandri;Δουκίσσης Πλακεντίας|Doukissis Plakentias;Παλλήνη|Pallini;Παιανία–Κάντζα|Paiania–Kantza;Κορωπί|Koropi;Αεροδρόμιο|Airport') },
};
export const TRANSFER_MIN = 5;
export const S = new Map(); // id (English name) -> { id, el, en, pos: { M1: 3, M3: 10 } }
for (const [lid, ln] of Object.entries(L)) {
  ln.ids = ln.st.map(([, en]) => en);
  ln.st.forEach(([el, en], i) => { if (!S.has(en)) S.set(en, { id: en, el, en, pos: {} }); S.get(en).pos[lid] = i; });
}
export const perMs = lid => L[lid].per * 60000;

function leg(l, a, b) {
  const pa = S.get(a).pos[l], pb = S.get(b).pos[l];
  const dir = pb > pa ? 1 : -1, n = Math.abs(pb - pa);
  const path = [];
  for (let i = pa; i !== pb + dir; i += dir) path.push(L[l].ids[i]);
  return { line: l, from: a, to: b, dir, n, path, min: Math.round(n * L[l].per) };
}

/** Fewest-stops route. Any two lines share an interchange, so one change is always enough. */
export function plan(from, to, only = null) {
  if (from === to || !S.has(from) || !S.has(to)) return null;
  const A = S.get(from), B = S.get(to);
  let best = null;
  const consider = legs => {
    const score = legs.reduce((s, x) => s + x.n, 0) + (legs.length - 1) * 100;
    if (!best || score < best.score) best = { legs, score };
  };
  for (const l of Object.keys(A.pos).filter(x => !only || x === only)) {
    if (l in B.pos) consider([leg(l, from, to)]);
    else for (const m of Object.keys(B.pos)) for (const x of L[l].ids) {
      if (x !== from && x !== to && m in S.get(x).pos) consider([leg(l, from, x), leg(m, x, to)]);
    }
  }
  return best?.legs ?? null;
}
export const totalMin = legs => legs.reduce((s, x) => s + x.min, 0) + (legs.length - 1) * TRANSFER_MIN;

/** Two neighbouring stations (the one just left, the next one) reveal the line and direction. */
export function connect(left, next) {
  const a = S.get(left), b = S.get(next);
  if (!a || !b) return null;
  for (const l of Object.keys(a.pos)) if (l in b.pos && Math.abs(b.pos[l] - a.pos[l]) === 1) return { line: l, dir: b.pos[l] > a.pos[l] ? 1 : -1 };
  return null;
}

/** What the sign on the train / platform says. Most Line 3 trains end at Doukissis Plakentias; only some go on to the Airport. */
export function signFor(l, dir, toId = null) {
  const ids = L[l].ids;
  if (l === 'M3' && dir > 0) {
    const beyond = toId && S.get(toId).pos.M3 > S.get('Doukissis Plakentias').pos.M3;
    return beyond ? { ids: ['Airport'], airportOnly: true } : { ids: ['Doukissis Plakentias', 'Airport'], airportOnly: false };
  }
  return { ids: [dir > 0 ? ids.at(-1) : ids[0]], airportOnly: false };
}
