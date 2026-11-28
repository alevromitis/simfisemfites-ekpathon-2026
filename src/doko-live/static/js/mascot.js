// Doko, the placeholder mascot (same art as docs/archive/doko.html). Always decorative: aria-hidden.
const INK = '#14213D';

export function dokoSvg(mood = 'happy') {
  const mouth = mood === 'oops' ? `<path d="M38 62q8-6 16 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : mood === 'alert' ? `<ellipse cx="46" cy="62" rx="6" ry="7" fill="${INK}"/>`
    : `<path d="M36 58q10 12 20 0" stroke="${INK}" stroke-width="3.5" fill="#fff" stroke-linecap="round"/>`;
  const extra = mood === 'alert'
    ? `<g transform="translate(66 4)"><path d="M10 2a7 7 0 0 1 7 7v6l3 4H0l3-4V9a7 7 0 0 1 7-7z" fill="#FFB02E" stroke="${INK}" stroke-width="2"/><circle cx="10" cy="22" r="3" fill="${INK}"/></g>`
    : mood === 'oops'
    ? `<g transform="translate(64 6) rotate(30 10 10)"><rect x="8" y="0" width="5" height="22" rx="2" fill="#7A869A"/><circle cx="10.5" cy="3" r="6" fill="none" stroke="#7A869A" stroke-width="4"/></g>`
    : '';
  return `<svg viewBox="0 0 92 92" aria-hidden="true" focusable="false" class="doko-svg">
  <ellipse cx="14" cy="42" rx="12" ry="18" fill="#FFB02E"/><ellipse cx="78" cy="42" rx="12" ry="18" fill="#FFB02E"/>
  <ellipse cx="46" cy="50" rx="33" ry="32" fill="#FFC93C" stroke="${INK}" stroke-width="1.5"/>
  <circle cx="35" cy="44" r="5" fill="${INK}"/><circle cx="57" cy="44" r="5" fill="${INK}"/>
  <circle cx="36.5" cy="42.5" r="1.6" fill="#fff"/><circle cx="58.5" cy="42.5" r="1.6" fill="#fff"/>
  <circle cx="26" cy="56" r="4" fill="#FF8FA3" opacity=".7"/><circle cx="66" cy="56" r="4" fill="#FF8FA3" opacity=".7"/>${mouth}${extra}</svg>`;
}

/** A DOM node with Doko in it (trusted, static markup only). */
export function doko(mood = 'happy', cls = 'mascot') {
  const wrap = document.createElement('span');
  wrap.className = cls;
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = dokoSvg(mood);
  return wrap;
}
