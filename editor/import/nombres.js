'use strict';
/* Nombres écrits comme Python, fichier de données .data.js. Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). */
(function (I) {
  // ── Nombres comme Python (même texte que json.dumps de l'ancien script, format des .data.js existants) : entiers Python = BigInt dans la sortie, flottants = Number ──
  class Raw { constructor(s) { this.s = s; } valueOf() { return Number(this.s); } toString() {
    return this.s; } } // nombre lu tel quel dans un fichier existant (gardé au caractère près)
  const DV = new DataView(new ArrayBuffer(8));
  function pyRound(x, n) { // round(x, n) de Python : arrondi exact de la valeur binaire, égalité vers le pair
    if (!isFinite(x) || x === 0) return x;
    DV.setFloat64(0, Math.abs(x)); const hi = DV.getUint32(0), lo = DV.getUint32(4), ex = (hi >>> 20) & 0x7ff;
    let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo), e; if (ex === 0) e = -1074; else { m |= 1n << 52n; e = ex - 1075; }
    let num = m * 10n ** BigInt(n), den = 1n; if (e >= 0) num <<= BigInt(e); else den <<= BigInt(-e);
    let q = num / den; const r2 = 2n * (num - q * den); if (r2 > den || (r2 === den && (q & 1n))) q += 1n;
    const s = q.toString(), t = n > 0 ? (s.length <= n ? '0.' + '0'.repeat(n - s.length) + s : s.slice(0, -n) + '.' + s.slice(-n)) : s;
    const v = Number(t); return x < 0 ? -v : v;
  }
  function pyRoundInt(x) { const f = Math.floor(x), d = x - f; return d > .5 ? f + 1 : d < .5 ? f : (f % 2 === 0 ? f : f + 1); }
  function pyRepr(x) { // repr(float) de Python
    if (Object.is(x, -0)) return '-0.0'; if (x === 0) return '0.0'; if (!isFinite(x)) return isNaN(x) ? 'NaN' : x > 0 ? 'Infinity' : '-Infinity';
    let [mt, es] = x.toExponential().split('e'); const e = +es, neg = mt[0] === '-'; if (neg) mt = mt.slice(1); const d = mt.replace('.', '');
    let o;
    if (e < -4 || e >= 16) o = d[0] + (d.length > 1 ? '.' + d.slice(1) : '') + 'e' + (e < 0 ? '-' : '+') + String(Math.abs(e)).padStart(2, '0');
    else if (e >= 0) o = d.length <= e + 1 ? d + '0'.repeat(e + 1 - d.length) + '.0' : d.slice(0, e + 1) + '.' + d.slice(e + 1);
    else o = '0.' + '0'.repeat(-e - 1) + d;
    return (neg ? '-' : '') + o;
  }
  function pysum(xs, ints) { // sum() de Python 3.12+ (somme compensée de Neumaier) ; ints[k] vrai : xs[k] est un entier Python
    let i = 0, k = 0; const n = xs.length;
    for (; k < n && ints && ints[k]; k++) i += xs[k];
    if (k === n) return { v: i, int: true };
    let hi = i + xs[k++], lo = 0;
    for (; k < n; k++) { const x = xs[k]; if (ints && ints[k]) { hi += x; continue; } const t = hi + x;
      if (Math.abs(hi) >= Math.abs(x)) lo += (hi - t) + x; else lo += (x - t) + hi; hi = t; }
    return { v: lo && isFinite(lo) ? hi + lo : hi, int: false };
  }
  const fsum = xs => pysum(xs).v;
  const pmod = (a, b) => { let m = a % b; if (m) { if ((b < 0) !== (m < 0)) m += b; } else m = b < 0 ? -0 : 0; return m; };
  function pyFloat(s) { // float(str) de Python ; null si refusé (ValueError)
    if (s == null) return null; s = String(s).trim();
    if (/^[+-]?(inf|infinity)$/i.test(s)) return s[0] === '-' ? -Infinity : Infinity; if (/^[+-]?nan$/i.test(s)) return NaN;
    if (!/^[+-]?((\d(_?\d)*)(\.(\d(_?\d)*)?)?|\.\d(_?\d)*)([eE][+-]?\d(_?\d)*)?$/.test(s)) return null;
    return Number(s.replace(/_/g, ''));
  }
  // hypot correctement arrondi (math.hypot de Python l'est presque toujours ; Math.hypot peut différer d'une unité du dernier chiffre, ce qui suffit à changer un arrondi)
  const dec = x => { DV.setFloat64(0, x); const hi = DV.getUint32(0), lo = DV.getUint32(4), ex = (hi >>> 20) & 0x7ff; let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
    if (ex === 0) return [m, -1074]; return [m | (1n << 52n), ex - 1075]; };
  const isqrt = n => { if (n < 2n) return n;
    if (n.toString(2).length > 100) { let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
    for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x;
    x = y; } } /* grands entiers (écarts d'exposant de plus de 50 bits entre les coordonnées) : l'estimation flottante ci-dessous est trop imprécise, la boucle de correction ne finissait pas */
    let x = BigInt(Math.floor(Math.sqrt(Number(n))));
    for (;;) { const y = (x + n / x) >> 1n; if (y >= x) { while (x * x > n) x -= 1n; while ((x + 1n) * (x + 1n) <= n) x += 1n; return x; } x = y; } };
  function hyp(...v) {
    v = v.map(Math.abs); if (!v.every(isFinite)) return Math.hypot(...v); v = v.filter(x => x !== 0); if (!v.length) return 0; if (v.length === 1) return v[0];
    const d = v.map(dec), e = Math.min(...d.map(q => q[1])); let S = 0n; for (const [m, ex] of d) { const M = m << BigInt(ex - e); S += M * M; }
    const k = Math.max(0, 120 - S.toString(2).length) >> 1 << 1, T = S << BigInt(k), r = isqrt(T), sticky = r * r !== T; // sqrt(S)·2^e = sqrt(T)·2^(e-k/2)
    const bl = r.toString(2).length, sh = bl - 53; let q = r >> BigInt(sh); const rem = r - (q << BigInt(sh)), half = 1n << BigInt(sh - 1);
    if (rem > half || (rem === half && (sticky || (q & 1n))) ) q += 1n;
    return Number(q) * 2 ** (sh + e - k / 2);
  }
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  function dumps(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'bigint') return v.toString();
    if (typeof v === 'number') return pyRepr(v);
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (typeof v === 'string') return JSON.stringify(v);
    if (v instanceof Raw) return v.s;
    if (Array.isArray(v)) return '[' + v.map(dumps).join(',') + ']';
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + dumps(v[k])).join(',') + '}';
  }
  // JSON lu en gardant le texte des nombres (Raw) : un objet gardé tel quel est réécrit au caractère près
  function parseRaw(s) {
    let i = 0; const ws = () => { while (i < s.length && ' \t\n\r'.includes(s[i])) i++; };
    function val() {
      ws(); const c = s[i];
      if (c === '{') { i++; const o = {}; ws(); if (s[i] === '}') { i++; return o; }
        for (;;) { ws(); const k = str(); ws(); if (s[i++] !== ':') throw new Error('JSON : « : » attendu'); o[k] = val(); ws(); if (s[i] === ',') { i++; continue; }
        if (s[i++] === '}') return o; throw new Error('JSON : « } » attendu'); } }
      if (c === '[') { i++; const a = []; ws(); if (s[i] === ']') { i++; return a; }
        for (;;) { a.push(val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i++] === ']') return a; throw new Error('JSON : « ] » attendu'); } }
      if (c === '"') return str();
      if (s.startsWith('true', i)) { i += 4; return true; } if (s.startsWith('false', i)) { i += 5; return false; } if (s.startsWith('null', i)) { i += 4; return null; }
      const m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(s.slice(i, i + 40)); if (!m) throw new Error('JSON illisible à ' + i); i += m[0].length; return new Raw(m[0]);
    }
    function str() { const a = i; i++; while (s[i] !== '"') { if (s[i] === '\\') i++; i++; if (i >= s.length) throw new Error('JSON : chaîne non fermée'); } i++;
      return JSON.parse(s.slice(a, i)); }
    const v = val(); ws(); if (i < s.length) throw new Error('JSON : texte en trop'); return v;
  }
  const num = v => v instanceof Raw ? Number(v.s) : v;
  const isIntLit = v => v instanceof Raw && /^-?\d+$/.test(v.s);
  function plain(v) { if (v instanceof Raw) return Number(v.s); if (Array.isArray(v)) return v.map(plain);
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = plain(v[k]); return o; } return v; }

  // ── Fichier de données : lieux/<type>/<lieu>/<el>.data.js (première ligne gardée telle quelle, nom de l'ancien script compris : la changer réécrirait tous les .data.js des jeux) ──
  const HEAD = '/* Données © contributeurs OpenStreetMap (ODbL) — tracé au sol et alentours. Hauteurs estimées (sauf OSM.ele, relevées). Généré par tools/make_site.py. */\n';
  const text = res => HEAD + 'const OSM=' + dumps(res) + ';\n';
  function parseData(t) { const k = t.indexOf('const OSM='); if (k < 0) throw new Error('const OSM= absent'); return parseRaw(t.slice(k + 10).trim().replace(/;$/, '')); }
  Object.assign(I, { Raw, pyRound, pyRoundInt, pyRepr, pysum, fsum, pmod, pyFloat, hyp, RAD, DEG, dumps, parseRaw, isIntLit, plain, text, parseData });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
