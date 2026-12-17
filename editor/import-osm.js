'use strict';
/* Import OSM d'un élément (osmrides#54, #57 point 7 ; docs/ref/import-osm.md) : portage en JavaScript, sans dépendance, de tools/make_site.py des jeux.
   Même entrée (extrait OSM : JSON de l'API 0.6 ou XML .osm ; fiche d'import <el>.fiche.json du dépôt de jeu), même sortie octet pour octet
   (lieux/<type>/<lieu>/<el>.data.js, `const OSM={…}`), plus les tags transportés `f.t` et `OSM.levels` (docs/ref/decor.md, voie.md).
   Réimport sélectif par catégorie (merge) : ce qui n'est pas choisi reste tel quel dans le fichier, au caractère près.
   Partagé par le serveur de l'éditeur (Node, require), les tests (Node) et l'interface (navigateur, window.ImportOSM : plan de téléchargement).
   Aucun nom ni coordonnée de lieu ici : tout vient de la fiche d'import. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.ImportOSM = f(); })(typeof self !== 'undefined' ? self : this, function () {

  // ── Nombres comme Python (même texte que json.dumps de make_site.py) : entiers Python = BigInt dans la sortie, flottants = Number ──
  class Raw { constructor(s) { this.s = s; } valueOf() { return Number(this.s); } toString() { return this.s; } } // nombre lu tel quel dans un fichier existant (gardé au caractère près)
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
    for (; k < n; k++) { const x = xs[k]; if (ints && ints[k]) { hi += x; continue; } const t = hi + x; if (Math.abs(hi) >= Math.abs(x)) lo += (hi - t) + x; else lo += (x - t) + hi; hi = t; }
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
  const dec = x => { DV.setFloat64(0, x); const hi = DV.getUint32(0), lo = DV.getUint32(4), ex = (hi >>> 20) & 0x7ff; let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo); if (ex === 0) return [m, -1074]; return [m | (1n << 52n), ex - 1075]; };
  const isqrt = n => { if (n < 2n) return n; if (n.toString(2).length > 100) { let x = 1n << BigInt((n.toString(2).length + 1) >> 1); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } } /* grands entiers (écarts d'exposant de plus de 50 bits entre les coordonnées) : l'estimation flottante ci-dessous est trop imprécise, la boucle de correction ne finissait pas */ let x = BigInt(Math.floor(Math.sqrt(Number(n)))); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) { while (x * x > n) x -= 1n; while ((x + 1n) * (x + 1n) <= n) x += 1n; return x; } x = y; } };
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
      if (c === '{') { i++; const o = {}; ws(); if (s[i] === '}') { i++; return o; } for (;;) { ws(); const k = str(); ws(); if (s[i++] !== ':') throw new Error('JSON : « : » attendu'); o[k] = val(); ws(); if (s[i] === ',') { i++; continue; } if (s[i++] === '}') return o; throw new Error('JSON : « } » attendu'); } }
      if (c === '[') { i++; const a = []; ws(); if (s[i] === ']') { i++; return a; } for (;;) { a.push(val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i++] === ']') return a; throw new Error('JSON : « ] » attendu'); } }
      if (c === '"') return str();
      if (s.startsWith('true', i)) { i += 4; return true; } if (s.startsWith('false', i)) { i += 5; return false; } if (s.startsWith('null', i)) { i += 4; return null; }
      const m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(s.slice(i, i + 40)); if (!m) throw new Error('JSON illisible à ' + i); i += m[0].length; return new Raw(m[0]);
    }
    function str() { const a = i; i++; while (s[i] !== '"') { if (s[i] === '\\') i++; i++; if (i >= s.length) throw new Error('JSON : chaîne non fermée'); } i++; return JSON.parse(s.slice(a, i)); }
    const v = val(); ws(); if (i < s.length) throw new Error('JSON : texte en trop'); return v;
  }
  const num = v => v instanceof Raw ? Number(v.s) : v;
  const isIntLit = v => v instanceof Raw && /^-?\d+$/.test(v.s);
  function plain(v) { if (v instanceof Raw) return Number(v.s); if (Array.isArray(v)) return v.map(plain); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = plain(v[k]); return o; } return v; }

  // ── Fichier de données : lieux/<type>/<lieu>/<el>.data.js ──
  const HEAD = '/* Données © contributeurs OpenStreetMap (ODbL) — tracé au sol et alentours. Hauteurs estimées (sauf OSM.ele, relevées). Généré par tools/make_site.py. */\n';
  const text = res => HEAD + 'const OSM=' + dumps(res) + ';\n';
  function parseData(t) { const k = t.indexOf('const OSM='); if (k < 0) throw new Error('const OSM= absent'); return parseRaw(t.slice(k + 10).trim().replace(/;$/, '')); }

  // ── Extrait OSM : JSON de l'API 0.6 (elements) ou XML .osm ; plusieurs extraits fusionnés (tuiles, objets complets), triés par id comme un extrait unique ──
  function xmlElements(x) {
    const out = [], ent = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()]);
    const attrs = s => { const o = {}; s.replace(/([\w:]+)="([^"]*)"/g, (m, k, v) => { o[k] = ent(v); }); return o; };
    const re = /<(node|way|relation)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g; let m;
    while ((m = re.exec(x))) {
      const a = attrs(m[2]), e = { type: m[1], id: +a.id, version: +(a.version || 0) }, body = m[4] || '';
      if (m[1] === 'node') { e.lat = Number(a.lat); e.lon = Number(a.lon); }
      const tg = {}; let has = false; body.replace(/<tag\b([^>]*)\/>/g, (q, s) => { const t = attrs(s); tg[t.k] = t.v; has = true; }); if (has) e.tags = tg;
      if (m[1] === 'way') { e.nodes = []; body.replace(/<nd\b([^>]*)\/>/g, (q, s) => { e.nodes.push(+attrs(s).ref); }); }
      if (m[1] === 'relation') { e.members = []; body.replace(/<member\b([^>]*)\/>/g, (q, s) => { const t = attrs(s); e.members.push({ type: t.type, ref: +t.ref, role: t.role || '' }); }); }
      out.push(e);
    }
    return out;
  }
  const elementsOf = d => typeof d === 'string' ? (/^\s*</.test(d) ? xmlElements(d) : JSON.parse(d).elements || []) : Array.isArray(d) ? d : (d && d.elements) || [];
  function mergeElements(list) { // plusieurs extraits : un objet par (type, id), version la plus récente ; nœuds, chemins puis relations, par id croissant
    const by = new Map();
    for (const d of list) for (const e of elementsOf(d)) { if (!e || !['node', 'way', 'relation'].includes(e.type)) continue; const k = e.type[0] + e.id, o = by.get(k); if (!o || (e.version || 0) > (o.version || 0)) by.set(k, e); }
    const R = { node: 0, way: 1, relation: 2 };
    return [...by.values()].sort((a, b) => R[a.type] - R[b.type] || a.id - b.id);
  }
  function index(els) {
    const NODE = new Map(), NTAG = new Map(), WAY = new Map(), RELS = [];
    for (const e of els) {
      const id = String(e.id);
      if (e.type === 'node') { NODE.set(id, { la: e.lat, lo: e.lon, v: e.version || 0 }); if (e.tags && Object.keys(e.tags).length) NTAG.set(id, e.tags); }
      else if (e.type === 'way') WAY.set(id, { nd: (e.nodes || []).map(String), t: e.tags || {}, v: e.version || 0 });
      else RELS.push({ id, t: e.tags || {}, v: e.version || 0, mem: (e.members || []).map(m => ({ type: m.type, ref: String(m.ref), role: m.role || '' })) });
    }
    return { NODE, NTAG, WAY, RELS };
  }

  // ── Catégories du réimport sélectif (docs/ref/import-osm.md) ──
  const CATS = [
    ['circuit', 'Circuit et tronçons de voie (tracé, repères, tunnels, niveaux, voies voisines)'],
    ['batiments', 'Bâtiments et toits (dont gare)'],
    ['chemins', 'Chemins, files, escaliers, entrées, barrières OSM'],
    ['eau', 'Eau (plans d\'eau, cours d\'eau)'],
    ['structures', 'Structures (tunnels, tranchées, ouvrages, quais railway=*)'],
    ['decor', 'Sol, végétation, rochers, arbres et points nommés'],
    ['tags', 'Attributs de traçabilité OSM (OSM.attrs : rôle, version) hors objets des autres catégories']];
  const catOfFeat = k => /^building/.test(k) ? 'batiments' : /^highway=/.test(k) ? 'chemins' : /^(natural=water|waterway=|water=)/.test(k) ? 'eau' : /^(man_made=|railway=)/.test(k) ? 'structures' : 'decor';
  const KEYCAT = { cps: 'circuit', tunnels: 'circuit', inversions: 'circuit', elements: 'circuit', stations: 'circuit', ele: 'circuit', trackNodes: 'circuit', levels: 'circuit', yardLv: 'circuit', others: 'circuit', othersLv: 'circuit', deco: 'circuit',
    polys: 'batiments', ctl: 'batiments', paths: 'chemins', stairs: 'chemins', widths: 'chemins', doors: 'chemins', barriers: 'chemins', trees: 'decor', pois: 'decor', attrs: 'tags' };
  const SRCCAT = { track: 'circuit', others: 'circuit', paths: 'chemins', polys: 'batiments', trees: 'decor' };
  const TKEYS = ['height', 'min_height', 'building:levels', 'roof:shape', 'roof:orientation', 'roof:height', 'roof:angle', 'roof:colour', 'roof:direction', 'roof:levels', 'roof:material', 'building:material', 'building:colour', 'colour', 'layer', 'level', 'material', 'tunnel:material', 'floor:material', 'surface', 'access', 'width'];

  // ── Construction (tools/make_site.py, même ordre et mêmes règles ; commentaires d'origine résumés) ──
  function build(input, specIn, opt) {
    opt = opt || {};
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements([input]);
    const specRaw = typeof specIn === 'string' ? parseRaw(specIn) : null, spec = specRaw ? plain(specRaw) : specIn;
    const { NODE, NTAG, WAY, RELS } = index(els), log = [], warnings = [], skipped = { paths: {}, polys: {} };
    const p = (...a) => log.push(a.join(' ')), warn = m => { warnings.push(m); log.push('ATTENTION : ' + m); };
    const [lat0, lon0] = spec.origin, kx = 111320 * Math.cos(lat0 * RAD);
    const W = m => { const w = WAY.get(String(m)); if (!w) throw new Missing(m); return w; };
    const nds = w => w.nd.filter(r => NODE.has(r)), tags = w => w.t, ver = w => w.v;
    const lvOfWay = t => { for (const k of ['layer', 'level']) { const v = pyFloat(String(t[k] ?? '').split(';')[0]); if (v != null && isFinite(v) && v !== 0) return v; } return null; }; // niveau OSM d'un tronçon (layer d'abord, puis level ; non nul)
    const WSRC = m => ['w' + m, BigInt(W(m).v)], NSRC = i => ['n' + i, BigInt(NODE.get(i).v)];
    const xy = (i, r = 2) => { const n = NODE.get(i); return [pyRound((n.lo - lon0) * kx, r), pyRound(-(n.la - lat0) * 111320, r)]; };
    const dist = (a, b) => hyp(b[0] - a[0], b[1] - a[1]);
    const TUNV = ['yes', 'true', '1', 'building_passage', 'culvert'];
    const levelInt = specRaw ? isIntLit(specRaw.level) : Number.isInteger(spec.level);
    if (spec.base) warn('mode « base » de la fiche (décor seul) non pris en charge par l\'import de l\'éditeur : le circuit n\'est pas relu');
    const track = (spec.track_ways || []).map(String);
    // ── circuit ──
    let C = null;
    if (!spec.base) try { C = circuit(); } catch (e) { if (e instanceof Missing || e instanceof Stop) warn('circuit non importé : ' + e.message + ' ; le circuit du fichier actuel est gardé'); else throw e; }
    function circuit() {
      const ends = new Map(), push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
      const miss = track.filter(m => !WAY.has(m)); if (miss.length) throw new Stop('tronçon(s) de voie absent(s) d\'OSM (supprimé(s) ou hors de l\'extrait) : ' + miss.map(m => 'w' + m).join(', '));
      for (const m of track) { const n = nds(W(m)); push(ends, n[0], m); push(ends, n[n.length - 1], m); }
      const cur = String(spec.start_way); let seq = nds(W(cur)); if (spec.start_reversed) seq = seq.slice().reverse();
      const used = new Set([cur]), chain = seq.slice(), ewy = Array(seq.length - 1).fill(cur); let last = seq[seq.length - 1];
      for (;;) {
        const nx = (ends.get(last) || []).filter(m => !used.has(m)); if (!nx.length) break;
        const m = nx[0]; used.add(m); let n = nds(W(m)); if (n[0] !== last) n = n.slice().reverse();
        chain.push(...n.slice(1)); last = n[n.length - 1]; for (let k = 1; k < n.length; k++) ewy.push(m);
      }
      if (used.size !== track.length) throw new Stop('circuit ouvert, tronçons non reliés : ' + track.filter(m => !used.has(m)).map(m => 'w' + m).join(', '));
      if (chain[0] !== chain[chain.length - 1]) throw new Stop('circuit ouvert : le circuit ne se referme pas');
      const chain_ways = ewy.filter((m, k) => k === 0 || ewy[k - 1] !== m);
      const raw = chain.slice(0, -1).map(i => xy(i)), N0 = raw.length;
      const L0 = fsum(raw.map((q, i) => dist(q, raw[(i + 1) % N0])));
      const is_tunnel = t => { const l = pyFloat(t.layer ?? '0'); const lay = l == null ? 0 : l; return TUNV.includes(t.tunnel) || (t.covered === 'yes' && lay < 0); };
      const tun_edges = new Map(), TUN_IGN = new Set((spec.tunnels_ignore || []).map(String)), ek = (a, b) => a < b ? a + ',' + b : b + ',' + a;
      for (const m of track) if (!TUN_IGN.has(m) && is_tunnel(tags(W(m)))) {
        const nn = nds(W(m)), l_ = tags(W(m)).layer ?? '0', k = /^\d+$/.test(l_.replace(/^-+/, '').replace(/\./g, '')) && pyFloat(l_) > 0 ? 'roof' : '';
        for (let j = 0; j + 1 < nn.length; j++) tun_edges.set(ek(nn[j], nn[j + 1]), k);
      }
      const cumr = [0]; for (let i = 0; i < N0; i++) cumr.push(cumr[i] + dist(raw[i], raw[(i + 1) % N0]));
      const tunnels = [];
      for (let i = 0; i < N0; i++) { const e = ek(chain[i], chain[i + 1]); if (tun_edges.has(e)) { const L = tunnels[tunnels.length - 1]; if (L && Math.abs(L[1] - cumr[i]) < 1e-6) L[1] = cumr[i + 1]; else tunnels.push([cumr[i], cumr[i + 1]].concat(tun_edges.get(e) ? [tun_edges.get(e)] : [])); } }
      const cmpL = (a, b) => { for (let k = 0; k < Math.min(a.length, b.length); k++) { if (a[k] < b[k]) return -1; if (a[k] > b[k]) return 1; } return a.length - b.length; };
      const tunnels_ground = tunnels.concat((spec.tunnels_extra || []).map(t => t.slice())).sort(cmpL);
      // repères lus dans OSM (roller_coaster:track), forcés au besoin par la fiche (tags)
      const ROLE_OF = { station: 'station', lift_hill: 'lift', brake_run: 'brake', waiting: 'brake', moving: 'brake', block_brake: 'brake', storage: 'brake', transfer: 'brake' };
      const role = m => (spec.roles || {})[m] || ROLE_OF[tags(W(m))['roller_coaster:track']] || 'run';
      const osm_iv = [];
      for (let i = 0; i < N0; i++) { const r = role(ewy[i]), L = osm_iv[osm_iv.length - 1]; if (L && L[3] === ewy[i] && Math.abs(L[2] - cumr[i]) < 1e-6) L[2] = cumr[i + 1]; else osm_iv.push([r, cumr[i], cumr[i + 1], ewy[i]]); }
      const auto = new Map(), stv = osm_iv.filter(v => v[0] === 'station'), st_groups = [];
      for (const v of stv) {
        const r_ = tags(W(v[3]))['roller_coaster:station'] || '', G = st_groups[st_groups.length - 1];
        if (G && Math.abs(G[2] - v[1]) < 1e-6 && (!r_ || r_ === G[0] || !G[0])) { G[2] = v[2]; G[0] = G[0] || r_; G[3].push(v[3]); } else st_groups.push([r_, v[1], v[2], [v[3]]]);
      }
      if (st_groups.length > 1) p('  gares :', JSON.stringify(st_groups.map(g => [g[0] || '?', pyRound(g[1], 1), pyRound(g[2], 1)])), '(seule la gare à s = 0 est exploitée par le moteur)');
      if (stv.length && stv[0][1] < 1 && st_groups.length && st_groups[0][0] === 'unload') warn('la gare de départ est taguée unload (débarquement)');
      const autoInt = new Set();
      if (stv.length && stv[0][1] < 1) {
        let e_ = stv[0][2]; for (const v of stv.slice(1)) if (Math.abs(v[1] - e_) < 1e-6) e_ = v[2];
        auto.set('st0', 0); autoInt.add('st0'); auto.set('st1', pyRound(e_, 1));
        const tv = stv.filter(v => tags(W(v[3]))['roller_coaster:track'] === 'station' && v[2] <= e_ + 1e-6);
        if (tv.length && tv[tv.length - 1][2] < e_ - .5) auto.set('stp', pyRound(tv[tv.length - 1][2], 1));
      } else warn('aucune gare (roller_coaster:track=station) au départ du circuit');
      const lfv = osm_iv.filter(v => v[0] === 'lift');
      if (lfv.length) { auto.set('lift0', pyRound(lfv[0][1], 1)); auto.set('lift1', pyRound(lfv[lfv.length - 1][2], 1)); }
      const bkv = osm_iv.filter(v => v[0] === 'brake' && (!lfv.length || v[1] >= lfv[0][1]));
      const auto_names = bk => {
        const tg_ = bk.map(v => tags(W(v[3]))['roller_coaster:track']); if (!bk.length) return [];
        let mv = tg_.findIndex(t => t === 'moving'); if (mv < 0) mv = bk.length;
        const nm = tg_.map((t, k) => k).filter(k => tg_[k] !== 'moving'), f = mv > 0 ? mv - 1 : (nm.length ? Math.max(...nm) : bk.length - 1);
        return Array.from({ length: f }, (x, k) => 'blk' + (k + 1)).concat(['brk'], tg_.slice(f + 1).map(t => t === 'moving' ? 'tr' : 'pre'));
      };
      const names = (spec.osm_brakes && spec.osm_brakes.length) ? spec.osm_brakes : auto_names(bkv);
      if (names.length !== bkv.length) throw new Stop(`osm_brakes : ${names.length} noms pour ${bkv.length} zones de freinage OSM`);
      names.forEach((nm, k) => {
        const v = bkv[k], a = pyRound(v[1], 1), b = pyRound(v[2], 1);
        if (nm.startsWith('blk')) { auto.set(nm, b); auto.set('bz' + nm.slice(3), a); }
        else if (nm === 'brk') { auto.set('brk', a); auto.set('fin', b); }
        else if (nm === 'tr' || nm === 'pre') { auto.set(nm + '0', a); auto.set(nm + '1', b); }
        else if (nm !== 'skip') throw new Stop('osm_brakes : nom inconnu ' + nm);
      });
      // tronçon moving AVANT le lift (entre la gare et le lift : Vol d'Icare, propriétaire 15/12) : écarté des zones de freinage ci-dessus, il donne quand même les repères
      // tr0 → tr1 (rail mobile du circuit, engine/voies/garage.js MOB) ; sans eux, le rail n'était ni dessiné ni cliquable dans l'éditeur. Seulement sans voie de garage
      // dans la fiche (clés garage, switch, gar…) : avec un garage (Zeus), ce tronçon appartient à l'aiguillage et rien ne change
      if (!auto.has('tr0') && !Object.keys(spec.paths || {}).some(k => /^(garage|switch|gar[AB]|gar\d+|gS)$/.test(k))) { const mv0 = osm_iv.find(v => v[0] === 'brake' && !bkv.includes(v) && tags(W(v[3]))['roller_coaster:track'] === 'moving'); if (mv0) { auto.set('tr0', pyRound(mv0[1], 1)); auto.set('tr1', pyRound(mv0[2], 1)); } }
      const T = new Map(auto), stags = spec.tags || {};
      for (const k of Object.keys(stags)) if (stags[k] !== null) T.set(k, stags[k]);
      for (const k of Object.keys(stags)) if (stags[k] === null) T.delete(k);
      for (const v of osm_iv) if (v[0] !== 'run') p(`  OSM ${v[0].padEnd(7)} s=${v[1].toFixed(1).padStart(6)}..${v[2].toFixed(1).padStart(6)} (${(v[2] - v[1]).toFixed(1)} m) way ${v[3]}`);
      p('repères (OSM puis fiche) :', JSON.stringify(Object.fromEntries([...T].sort((a, b) => a[1] - b[1]))));
      // tracé : rééchantillonné au mètre, lissé (sauf zones keep)
      const resample = (pts, step) => {
        const P = pts.concat([pts[0]]), cum = [0]; for (let i = 0; i + 1 < P.length; i++) cum.push(cum[i] + dist(P[i], P[i + 1]));
        const n = pyRoundInt(cum[cum.length - 1] / step), o = []; let j = 0;
        for (let k = 0; k < n; k++) { const s = k * cum[cum.length - 1] / n; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1); o.push([P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f]); }
        return o;
      };
      const smooth = (a, w, passes, ints) => { // ints[i] : a[i] est un entier Python (hauteur de la gare hors profil)
        for (let ps = 0; ps < passes; ps++) {
          const L = a.length, d = (w + 1) ** 2;
          a = a.map((x, i) => a[0].map((z, c) => { const xs = [], it = []; for (let k = -w; k <= w; k++) { const q = pmod(i + k, L); xs.push(a[q][c] * (w + 1 - Math.abs(k))); it.push(!!(ints && ps === 0 && ints[q])); } return pysum(xs, it).v / d; }));
        }
        return a;
      };
      let pts = resample(raw, 1.0); const n = pts.length, S = i => i * L0 / n;
      const [sw, sp] = spec.smooth || [3, 2], sm = smooth(pts, sw, sp), keepZ = spec.keep || [], keep = s => keepZ.some(([a, b]) => a <= s && s <= b);
      pts = smooth(pts.map((q, i) => keep(S(i)) ? q : sm[i]), 1, 1);
      // profil en hauteur (fiche ; « ele » des nœuds de voie si présent)
      let H = spec.profile; const level = spec.level;
      const fnum = x => pyFloat(String(x == null ? 'None' : x).replace(/,/g, '.').replace(/m/g, '').trim());
      const ELE = []; for (let i = 0; i < N0; i++) { const e = fnum((NTAG.get(chain[i]) || {}).ele); if (e != null) ELE.push([cumr[i], e]); }
      let ele_pts = [];
      if (ELE.length) {
        let g0 = spec.ele_ground;
        if (g0 == null) { const st_e = ELE.filter(([a]) => a <= (auto.has('st1') ? auto.get('st1') : 0) + .5).map(q => q[1]).sort((a, b) => a - b); g0 = st_e.length ? st_e[Math.floor(st_e.length / 2)] - level : null; }
        if (g0 == null) warn(ELE.length + ' nœuds de voie ont « ele » mais aucune référence du sol (fiche ele_ground, ou ele sur un nœud de la gare) : ignorés');
        else {
          ele_pts = ELE.map(([a, e]) => [pyRound(a, 1), pyRound(e - g0, 2)]); const kp = spec.ele_keep ?? 10;
          H = H.filter(q => ele_pts.every(([a]) => Math.abs(q[0] - a) > kp)).concat(ele_pts.map(q => q.slice())).sort((a, b) => a[0] - b[0]);
          p(`  hauteurs relevées (ele, sol ${g0.toFixed(2)} m) : ${ele_pts.length} points ; le reste du profil est ESTIMÉ`);
        }
      } else p('  aucune hauteur relevée (ele) sur la voie : profil ESTIMÉ (fiche)');
      const hraw = s => { for (let k = 0; k + 1 < H.length; k++) { const a = H[k], b = H[k + 1]; if (a[0] <= s && s <= b[0]) { let f = (s - a[0]) / (b[0] - a[0]); if (a.length < 3) f = (1 - Math.cos(Math.PI * f)) / 2; return [a[1] + (b[1] - a[1]) * f, false]; } } return [level, levelInt]; };
      const hr = Array.from({ length: n }, (x, i) => hraw(S(i)));
      const hs = smooth(hr.map(q => [q[0]]), 3, 2, hr.map(q => q[1])).map(q => q[0]), hInt = Array(n).fill(false);
      const [fa, fb] = spec.flat; for (let i = 0; i < n; i++) if (S(i) < fa || S(i) > fb) { hs[i] = level; hInt[i] = levelInt; }
      // inversions (fiche) : vrilles, loopings estimés, loopings dessinés dans OSM
      let rows = Array.from({ length: n }, (x, i) => { const r = [pts[i][0], hs[i], pts[i][1], 0.0, S(i)]; r.hi = hInt[i]; return r; });
      const tan2 = i => { const a = pts[pmod(i - 1, n)], b = pts[(i + 1) % n], l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const nrm3 = v => { const l = Math.sqrt(fsum(v.map(c => c * c))) || 1; return v.map(c => c / l); };
      const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot3 = (a, b) => fsum(a.map((x, k) => x * b[k]));
      const bankOf = (Q, newL) => { let Rf = null; const bank = [];
        for (let k = 1; k + 1 < Q.length; k++) {
          const T3 = nrm3([Q[k + 1][0] - Q[k - 1][0], Q[k + 1][1] - Q[k - 1][1], Q[k + 1][2] - Q[k - 1][2]]), R0 = nrm3([-T3[2], 0, T3[0]]), U0 = cross3(R0, T3);
          Rf = Rf === null ? R0 : nrm3([0, 1, 2].map(c => Rf[c] - dot3(Rf, T3) * T3[c]));
          const U = cross3(Rf, T3); let b = Math.atan2(-dot3(U, R0), dot3(U, U0)) * DEG;
          if (bank.length) b += 360 * pyRoundInt((bank[bank.length - 1] - b) / 360); bank.push(b);
        }
        const rest = bank[bank.length - 1] - 360 * pyRoundInt(bank[bank.length - 1] / 360);
        newL.forEach((w, k) => { w[3] = bank[k] - rest * k / (newL.length - 1); }); return bank;
      };
      const INV = (spec.inversions || []).map((iv, k) => [iv, specRaw && specRaw.inversions ? specRaw.inversions[k] : null]).sort((a, b) => b[0].s0 - a[0].s0), inv_ground = [];
      for (const [iv, ivRaw] of INV) {
        const s0 = iv.s0, s1 = iv.s1;
        if (iv.type === 'corkscrew') {
          const nn = iv.n ?? 1, r = iv.r ?? 1.2;
          rows.forEach((w, i) => { if (s0 <= w[4] && w[4] <= s1) { const u = (w[4] - s0) / (s1 - s0), b = 2 * Math.PI * nn * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)) * ((iv.dir ?? 1) > 0 ? 1 : -1); const [tx, tz] = tan2(i); w[0] += r * Math.sin(b) * -tz; w[2] += r * Math.sin(b) * tx; w[1] += r * (1 - Math.cos(b)); w.hi = false; w[3] = b * DEG; } });
          inv_ground.push([iv, ivRaw, s0, s1]);
        } else if (iv.type === 'loop' && iv.osm) {
          const I = rows.map((w, i) => i).filter(i => s0 <= rows[i][4] && rows[i][4] <= s1), A = rows[I[0]], B = rows[I[I.length - 1]];
          let ax = B[0] - A[0], az = B[2] - A[2]; const al = hyp(ax, az); ax /= al; az /= al; const pr = w => (w[0] - A[0]) * ax + (w[2] - A[2]) * az;
          let c1 = I[0]; for (const i of I) { if (pr(rows[i]) > pr(rows[c1])) c1 = i; else if (pr(rows[c1]) - pr(rows[i]) > 3) break; }
          let c2 = c1; for (const i of I) { if (i <= c1) continue; if (pr(rows[i]) < pr(rows[c2])) c2 = i; else if (pr(rows[i]) - pr(rows[c2]) > 3) break; }
          if (c2 === c1) throw new Stop(`looping OSM s=${s0}..${s1} : aucun rebroussement dans le tracé`);
          const R = (pr(rows[c1]) - pr(rows[c2])) / 2, xc = pr(rows[c2]) + R;
          const e1 = Math.max(...I.filter(i => i < c1 && pr(rows[i]) <= xc)), e2 = Math.min(...I.filter(i => i > c2 && pr(rows[i]) >= xc));
          const leg = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push([rows[i][0], rows[i][2], rows[i][4], pr(rows[i]) - xc]); return o; };
          const at = (L_, x) => { for (let k = 0; k + 1 < L_.length; k++) { const P = L_[k], Q = L_[k + 1]; if ((P[3] - x) * (Q[3] - x) <= 0 && P[3] !== Q[3]) { const f = (x - P[3]) / (Q[3] - P[3]); return [0, 1, 2].map(c => P[c] + (Q[c] - P[c]) * f); } } let bst = L_[0]; for (const q of L_) if (Math.abs(q[3] - x) < Math.abs(bst[3] - x)) bst = q; return bst.slice(0, 3); };
          const legs = [leg(e1, c1), leg(c1, c2), leg(c2, e2)], Hh = iv.h ?? 20, hb0 = rows[e1][1], hb1 = rows[e2][1], K = iv.k ?? 96, nw = [];
          for (let k = 0; k <= K; k++) { const th = 2 * Math.PI * k / K, x = R * Math.sin(th), g = th <= Math.PI / 2 ? legs[0] : th <= 3 * Math.PI / 2 ? legs[1] : legs[2]; const [px, pz, sg] = at(g, x), hb = hb0 + (hb1 - hb0) * k / K; nw.push([px, hb + Hh / 2 * (1 - Math.cos(th)), pz, 0.0, sg]); }
          for (let k = 1; k < K; k++) nw[k][4] = Math.max(nw[k][4], nw[k - 1][4] + 1e-3);
          const Q = rows.slice(Math.max(0, e1 - 1), e1).concat(nw, rows.slice(e2 + 1, e2 + 2)); bankOf(Q, nw);
          rows.splice(e1, e2 - e1 + 1, ...nw);
          p(`looping OSM s=${rows[e1][4].toFixed(1)}..${nw[nw.length - 1][4].toFixed(1)} (au sol) : recul ${(2 * R).toFixed(1)} m, hauteur ${Hh} m`);
          inv_ground.push([iv, ivRaw, nw[0][4], nw[nw.length - 1][4]]);
        } else if (iv.type === 'loop') {
          const i0 = rows.findIndex(w => w[4] >= s0); let i1 = 0; rows.forEach((w, i) => { if (w[4] <= s1) i1 = i; });
          const A = rows[i0], B = rows[i1], Lg = hyp(B[0] - A[0], B[2] - A[2]), tx = (B[0] - A[0]) / Lg, tz = (B[2] - A[2]) / Lg, sd = iv.side ?? 1, nx = -tz * sd, nz = tx * sd;
          const dc = Lg * (iv.at ?? .5), hc = A[1] + (B[1] - A[1]) * dc / Lg, bh = (iv.h ?? 20) / 2, Wd = iv.w ?? 6, e = iv.e ?? 3, ease = u => (1 - Math.cos(Math.PI * u)) / 2;
          const curve = (a, k) => {
            const P = []; for (let j = 0; j <= k; j++) P.push([dc * j / k, -e / 2 * ease(j / k), A[1] + (hc - A[1]) * j / k]);
            for (let j = 1; j <= k; j++) { const th = 2 * Math.PI * j / k; P.push([dc + a * Math.sin(th), -e / 2 + e * th / (2 * Math.PI) + Wd * Math.sin(th / 2) ** 2, hc + bh * (1 - Math.cos(th))]); }
            for (let j = 1; j <= k; j++) P.push([dc + (Lg - dc) * j / k, e / 2 * (1 - ease(j / k)), hc + (B[1] - hc) * j / k]);
            const Cc = [0]; for (let j = 1; j < P.length; j++) Cc.push(Cc[j - 1] + hyp(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1], P[j][2] - P[j - 1][2])); return [P, Cc];
          };
          const target = iv.len ?? 4 * Lg; let lo = .5, hi = 80.0, a = 0;
          for (let k = 0; k < 40; k++) { a = (lo + hi) / 2; const Cc = curve(a, 300)[1]; if (Cc[Cc.length - 1] < target) lo = a; else hi = a; }
          const [P, Cc] = curve(a, 3000), m = Math.max(2, pyRoundInt(Cc[Cc.length - 1])), nw = []; let j = 0;
          for (let k = 0; k <= m; k++) { const c = Cc[Cc.length - 1] * k / m; while (j < Cc.length - 2 && Cc[j + 1] < c) j++; const f = (c - Cc[j]) / ((Cc[j + 1] - Cc[j]) || 1), [d, lat, h] = [0, 1, 2].map(q => P[j][q] + (P[j + 1][q] - P[j][q]) * f); nw.push([A[0] + tx * d + nx * lat, h, A[2] + tz * d + nz * lat, 0.0, A[4] + (B[4] - A[4]) * k / m]); }
          const Q = rows.slice(Math.max(0, i0 - 1), i0).concat(nw, rows.slice(i1 + 1, i1 + 2)); bankOf(Q, nw);
          rows.splice(i0, i1 - i0 + 1, ...nw);
          inv_ground.push([iv, ivRaw, A[4], B[4]]);
        }
      }
      const nr = rows.length, SG = rows.map(w => w[4]), P2 = rows.map(w => [w[0], w[2]]), HS = rows.map(w => w[1]);
      p(`longueur au sol ${L0.toFixed(1)} m, ${n} points`);
      const step = spec.cp_step ?? 3, inInv = s => inv_ground.some(g => g[2] - 6 <= s && s <= g[3] + 6);
      let CR = []; for (let i = 0; i < nr;) { CR.push(i); i += inInv(SG[i]) ? 1 : step; }
      const argS = s => { let b = 0; for (let r = 1; r < nr; r++) if (Math.abs(SG[r] - s) < Math.abs(SG[b] - s)) b = r; return b; };
      if (T.has('stp')) { const ti = !inv_ground.length ? pyRoundInt(T.get('stp') * n / L0) : argS(T.get('stp')); if (!CR.includes(ti)) CR = CR.concat([ti]).sort((a, b) => a - b); }
      const tagr = new Map();
      for (const [k, s] of T) { const ti = !inv_ground.length ? pyRoundInt(s * n / L0) : argS(s); let c = -1; for (const q of CR) if (q <= ti && q > c) c = q; if (!tagr.has(c)) tagr.set(c, []); tagr.get(c).push(k); }
      const cps = [], cpsOut = [];
      for (const i of CR) { const w = rows[i], row = [pyRound(w[0], 2), pyRound(w[1], 2), pyRound(w[2], 2), w[3] ? pyRound(w[3], 1) : 0]; cps.push(row); cpsOut.push([row[0], w.hi ? BigInt(w[1]) : row[1], row[2], w[3] ? row[3] : 0n].concat(tagr.get(i) || [])); }
      // abscisse du moteur (longueur 3D le long de la spline Catmull-Rom des points de contrôle, comme le moteur)
      const engine_s = sg => {
        const m = cps.length, SUB = 24; let fi;
        if (inv_ground.length) { let r = nr - 1; for (let q = 1; q < nr; q++) if (SG[q] >= sg) { r = q; break; } const rf = r - 1 + (sg - SG[r - 1]) / ((SG[r] - SG[r - 1]) || 1); let jj = 0; CR.forEach((c, q) => { if (c <= rf) jj = q; }); const nx_ = jj + 1 < CR.length ? CR[jj + 1] : nr; fi = jj + (rf - CR[jj]) / (nx_ - CR[jj]); }
        else fi = sg * n / L0 / step;
        const pt = (i, t) => { const P = [-1, 0, 1, 2].map(d => cps[pmod(i + d, m)]), t2 = t * t, t3 = t2 * t; return [0, 1, 2].map(k => .5 * ((2 * P[1][k]) + (-P[0][k] + P[2][k]) * t + (2 * P[0][k] - 5 * P[1][k] + 4 * P[2][k] - P[3][k]) * t2 + (-P[0][k] + 3 * P[1][k] - 3 * P[2][k] + P[3][k]) * t3)); };
        const i0 = Math.trunc(fi), jt = pmod(pyRoundInt((fi - i0) * SUB), SUB); let acc = 0.0, prev = null;
        for (let i = 0; i <= i0; i++) for (let j = 0; j < SUB; j++) { const q = pt(i, j / SUB); if (prev) acc += hyp(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]); prev = q; if (i === i0 && j === jt) return acc; }
        return acc;
      };
      const tunOut = tunnels_ground.map(t => [pyRound(engine_s(t[0]), 1), pyRound(engine_s(t[1]), 1)].concat(t.slice(2)));
      p('tunnels (s moteur) :', JSON.stringify(tunOut));
      const inversions = inv_ground.slice().sort((a, b) => a[2] - b[2]).map(([iv, ivRaw, a, b]) => ({ type: iv.type, s0: pyRound(engine_s(a), 1), s1: pyRound(engine_s(b), 1), n: iv.n == null ? 1n : (ivRaw ? (isIntLit(ivRaw.n) ? BigInt(iv.n) : iv.n) : (Number.isInteger(iv.n) ? BigInt(iv.n) : iv.n)) }));
      const el_iv = [];
      for (let i = 0; i < N0; i++) { const ty = tags(W(ewy[i]))['roller_coaster:element']; if (!ty) continue; const L = el_iv[el_iv.length - 1]; if (L && L[0] === ty && Math.abs(L[2] - cumr[i]) < 1e-6) { L[2] = cumr[i + 1]; if (!L[3].includes(ewy[i])) L[3].push(ewy[i]); } else el_iv.push([ty, cumr[i], cumr[i + 1], [ewy[i]]]); }
      const elements = el_iv.map(([ty, a, b, ws]) => ({ type: ty, s0: pyRound(engine_s(a), 1), s1: pyRound(engine_s(b), 1), id: ws.map(m => 'w' + m) }));
      const stations = st_groups.length > 1 || st_groups.some(g => g[0]) ? st_groups.map(g => ({ role: g[0] || 'load', s0: pyRound(engine_s(g[1]), 1), s1: pyRound(engine_s(g[2]), 1), id: g[3].map(m => 'w' + m) })) : [];
      const ele_out = ele_pts.map(([a, h]) => [pyRound(engine_s(a), 1), h]);
      // niveaux OSM des tronçons du circuit (layer d'abord, puis level ; non nuls) -> OSM.levels=[[s0,s1,lv],…] (s du moteur ; docs/ref/voie.md « Ordre vertical »)
      const lv_iv = [];
      for (let i = 0; i < N0; i++) { const v = lvOfWay(tags(W(ewy[i]))); if (v === null) continue; const L = lv_iv[lv_iv.length - 1]; if (L && L[2] === v && Math.abs(L[1] - cumr[i]) < 1e-6) L[1] = cumr[i + 1]; else lv_iv.push([cumr[i], cumr[i + 1], v]); }
      const levels = lv_iv.map(([a, b, v]) => [pyRound(engine_s(a), 1), pyRound(engine_s(b), 1), Number.isInteger(v) ? BigInt(v) : v]);
      // nœuds de voie (#74, renvoi de « ele » vers OSM, docs/ref/editeur.md) : [s du moteur, 'n<id>', version, ele lue (m) ou null, 1 = nœud du tronçon de gare de départ]
      const stN = new Set(nds(W(cur))), track_nodes = chain.slice(0, -1).map((i, k) => [pyRound(engine_s(cumr[k]), 1), 'n' + i, BigInt(NODE.get(i).v || 0), fnum((NTAG.get(i) || {}).ele), stN.has(i) ? 1n : 0n]);
      // ways du circuit tagués tunnel (#74, matière des tunnels de voie) : abscisses du moteur de chacun, pour OSM.attrs rôle 'tunnel'
      const tun_ways = []; for (let i = 0; i < N0; i++) { const m = ewy[i]; if (!tun_edges.has(ek(chain[i], chain[i + 1]))) continue; const L = tun_ways.find(t => t[0] === m && Math.abs(t[2] - cumr[i]) < 1e-6); if (L) L[2] = cumr[i + 1]; else tun_ways.push([m, cumr[i], cumr[i + 1]]); }
      return { chain_ways, raw, cps, cpsOut, tunnels: tunOut, inversions, elements, stations, ele_out, levels, track_nodes, tun_ways: tun_ways.map(([m, a, b]) => [m, pyRound(engine_s(a), 1), pyRound(engine_s(b), 1)]), warnOpen: null };
    }
    // ── décor ──
    const [X0, X1, Z0, Z1] = spec.bbox, inb = q => X0 <= q[0] && q[0] <= X1 && Z0 <= q[1] && q[1] <= Z1;
    const pathIds = v => (Array.isArray(v) ? v : [v]).map(String);
    function chain_pts(v) {
      if (!Array.isArray(v)) return nds(W(v)).map(i => xy(i, 1));
      let out = [];
      for (const w of v) {
        let n = nds(W(w));
        if (out.length && n[n.length - 1] === out[out.length - 1]) n = n.slice().reverse();
        else if (out.length && n[0] !== out[out.length - 1] && n[n.length - 1] !== out[out.length - 1]) {
          if ((out.length === nds(W(v[0])).length && n[0] === out[0]) || n[n.length - 1] === out[0]) { out = out.slice().reverse(); n = n[0] === out[out.length - 1] ? n : n.slice().reverse(); }
          else throw new Stop('chemin de la fiche : w' + w + ' ne touche pas le tronçon précédent');
        }
        out = out.concat(out.length ? n.slice(1) : n);
      }
      return out.map(i => xy(i, 1));
    }
    const paths = spec.paths || {}, SPATHS = new Set(Object.values(paths).flatMap(pathIds));
    const drop = new Set(track.concat((spec.drop_ways || []).map(String), Object.values(paths).filter(v => !Array.isArray(v)).map(String)));
    const DECO_D = 25, deco = [], DECO = new Set();
    if (C) {
      const RCW = new Map(); for (const [m, w] of WAY) if (tags(w).roller_coaster === 'track' && nds(w).length > 1) RCW.set(m, nds(w));
      const par = new Map([...RCW.keys()].map(m => [m, m])), rt = a => { while (par.get(a) !== a) { par.set(a, par.get(par.get(a))); a = par.get(a); } return a; };
      const byn = new Map(); for (const [m, n_] of RCW) for (const x_ of n_) { if (!byn.has(x_)) byn.set(x_, []); byn.get(x_).push(m); }
      for (const ms of byn.values()) for (const m of ms.slice(1)) par.set(rt(m), rt(ms[0]));
      const comps = new Map(); for (const m of RCW.keys()) { const r = rt(m); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(m); }
      const cyc = ms => ms.reduce((a, m) => a + RCW.get(m).length - 1, 0) >= new Set(ms.flatMap(m => RCW.get(m))).size;
      const trk = new Set(track), others_c = [...comps.values()].filter(ms => cyc(ms) && !ms.some(m => trk.has(m))).map(ms => ms.flatMap(m => RCW.get(m).map(x_ => xy(x_))));
      const dmin = (P, Q) => { const Q2 = Q.filter((q, k) => k % 2 === 0), QQ = Q2.length ? Q2 : Q; let b = Infinity; for (const a of P) for (const q of QQ) { const d = Math.hypot(q[0] - a[0], q[1] - a[1]); /* seulement comparée à des seuils */ if (d < b) b = d; } return b; };
      for (const ms of comps.values()) {
        if (cyc(ms) || ms.some(m => drop.has(m) || SPATHS.has(m)) || ms.some(m => (tags(WAY.get(m))['roller_coaster:track'] ?? 'track') !== 'track')) continue;
        const P = ms.flatMap(m => RCW.get(m).map(x_ => xy(x_))), d_ = dmin(P, C.raw);
        if (d_ < DECO_D && others_c.every(Q => d_ < dmin(P, Q))) for (const m of ms.slice().sort()) { deco.push({ p: RCW.get(m).map(x_ => xy(x_, 1)), id: 'w' + m, v: BigInt(ver(WAY.get(m))) }); DECO.add(m); }
      }
      if (deco.length) p('voies décoratives (hors circuit, immobiles) :', [...DECO].sort().join(', '));
    }
    for (const m of DECO) drop.add(m);
    const KEYS = ['building', 'building:part', 'playground', 'highway', 'natural', 'landuse', 'leisure', 'water', 'waterway', 'barrier', 'amenity', 'tourism', 'man_made', 'railway', 'attraction', 'power', 'bridge:support', 'place', 'boundary', 'wall', 'level'];
    const feats = [], others = [], others_src = [], others_lv = [];
    const PETIT = 8; // emprise (m) sous laquelle un polygone / une ligne est importé à 0,01 m au lieu de 0,1 m (colonnes, poteaux, piliers, petits bâtiments) : seuil ESTIMÉ, un cercle de 1 m arrondi à 0,1 m devient bosselé (±10 %)
    const xyF = ids => { const q = ids.map(i => xy(i, 2)); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const a of q) { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]); } return Math.max(x1 - x0, z1 - z0) < PETIT ? q : ids.map(i => xy(i, 1)); };
    const area = P => fsum(P.map((q, i) => q[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * q[1])) / 2;
    const inside = (pt, P) => { let c = false, j = P.length - 1; for (let i = 0; i < P.length; i++) { if ((P[i][1] > pt[1]) !== (P[j][1] > pt[1]) && pt[0] < (P[j][0] - P[i][0]) * (pt[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; j = i; } return c; };
    const PED_AREA = ['footway', 'pedestrian', 'path', 'steps', 'living_street', 'cycleway']; // area:highway piéton ; service et autres : pas de zone piétonne
    const isped = t => (t.highway === 'pedestrian' && (t.area === 'yes' || t.type === 'multipolygon')) || PED_AREA.includes(t['area:highway']) || t.place === 'square';
    const lay = t => { const v = pyFloat(t.layer ?? '0'); return v == null ? 0 : v; };
    const lvl = t => { let v = 0; for (const k of ['layer', 'level']) for (const x of String(t[k] ?? '').replace(/,/g, ';').split(';')) { const f = pyFloat(x); if (f != null && f < v) v = f; } return v; };
    const numTag = (s, m) => pyFloat(String(s ?? '').replace(/,/g, '.').replace(/m/g, '').trim());
    const bheight = t => { for (const [k, m] of [['height', 1], ['building:levels', 3]]) { const f = numTag(t[k]); if (f == null) continue; const v = f * m; if (0 < v && v < 200) return pyRound(v, 2); } return null; };
    const wnum = t => { const v = numTag(t.width); return v != null && 0.3 < v && v < 20 ? v : null; };
    const iscov = t => TUNV.includes(t.tunnel) || t.covered === 'yes' || ['yes', 'corridor'].includes(t.indoor) || lay(t) < 0;
    function add(t, pp, closed, holes, src) {
      if ('demolished:building' in t) return; // bâtiment démoli (cadastre) : seul objet écarté exprès (propriétaire 3/12)
      let kind = isped(t) ? 'highway=pedestrian' : 'area:highway' in t ? (closed ? 'area:highway=' + t['area:highway'] : null) : (k => k ? k + '=' + t[k] : null)(KEYS.find(k => k in t)); // area:highway non piéton (service…) : aire au sol, non praticable (1/12 : importée, plus écartée)
      if (kind === 'natural=bare_rock') kind = 'natural=rock';
      if (!(kind && pp.some(inb))) return;
      const f = { k: kind, n: t.name ?? null, c: closed ? 1n : 0n, p: pp };
      if (src) { f.id = src[0]; f.v = src[1]; }
      const hw = kind.startsWith('highway=');
      if (hw && !closed && iscov(t)) f.cv = 1n;
      if (hw && !closed && lvl(t) < 0) f.lv = lvl(t);
      if (kind.startsWith('building') && bheight(t)) f.bh = bheight(t);
      if (hw && !closed && t.bridge != null && t.bridge !== 'no' && !iscov(t)) { f.br = BigInt(Math.max(1, Math.trunc(lay(t)))); if (wnum(t)) f.w = wnum(t); }
      if (closed && holes) { const h = holes.filter(q => q.length > 3 && inside(q[0], pp)).map(q => area(q) * area(pp) < 0 ? q : q.slice().reverse()); if (h.length) f.h = h; }
      if (kind.startsWith('building') || kind.startsWith('area:highway=') || /^man_made=(tunnel|excavation|structure)$/.test(kind) || 'layer' in t || 'level' in t || 'access' in t || (!opt.sansNouveaux && (hw || kind.startsWith('attraction=')))) { const g = {}; for (const k of TKEYS) if (k in t) g[k] = t[k]; if (Object.keys(g).length) f.t = g; }
      feats.push(f);
    }
    for (const [wid, w] of WAY) {
      const t = tags(w), n_ = nds(w); if (!Object.keys(t).length || !n_.length) continue;
      const pp = xyF(n_);
      if (t.roller_coaster) { if (!spec.base && !track.includes(wid) && !drop.has(wid) && pp.some(inb)) { others.push(pp); others_src.push(['w' + wid, BigInt(w.v)]); others_lv.push(lvOfWay(t)); } continue; }
      if (drop.has(wid) && !(SPATHS.has(wid) && t.highway && (iscov(t) || (t.bridge != null && t.bridge !== 'no')))) continue;
      add(t, pp, n_[0] === n_[n_.length - 1], null, ['w' + wid, BigInt(w.v)]);
    }
    function rings_of(ids) {
      const segs = ids.filter(m => WAY.has(m) && nds(WAY.get(m)).length > 1).map(m => nds(WAY.get(m))), out = [];
      while (segs.length) {
        let cur = segs.shift();
        while (cur[0] !== cur[cur.length - 1]) {
          let found = false;
          for (let k = 0; k < segs.length; k++) {
            const sg = segs[k], rv = sg.slice().reverse();
            if (sg[0] === cur[cur.length - 1]) { cur = cur.concat(sg.slice(1)); segs.splice(k, 1); found = true; break; }
            if (sg[sg.length - 1] === cur[cur.length - 1]) { cur = cur.concat(rv.slice(1)); segs.splice(k, 1); found = true; break; }
            if (sg[sg.length - 1] === cur[0]) { cur = sg.slice(0, -1).concat(cur); segs.splice(k, 1); found = true; break; }
            if (sg[0] === cur[0]) { cur = rv.slice(0, -1).concat(cur); segs.splice(k, 1); found = true; break; }
          }
          if (!found) break;
        }
        if (cur[0] === cur[cur.length - 1] && cur.length > 3) out.push(cur.map(i => xy(i, 1)));
      }
      return out;
    }
    for (const r of RELS) {
      const t = r.t, RS = ['r' + r.id, BigInt(r.v)];
      if (t.type === 'multipolygon' && isped(t)) {
        const mem = r.mem.filter(m => m.type === 'way'), inner = rings_of(mem.filter(m => m.role === 'inner').map(m => m.ref));
        for (const ring of rings_of(mem.filter(m => m.role !== 'inner').map(m => m.ref))) add(t, ring, true, inner, RS);
      } else if (t.type === 'multipolygon') {
        const mem = r.mem.filter(m => m.type === 'way' && WAY.has(m.ref)), holes = rings_of(mem.filter(m => m.role === 'inner').map(m => m.ref));
        const outs = mem.filter(m => m.role !== 'inner').map(m => m.ref), rings = rings_of(outs);
        for (const ring of rings) add(t, ring, true, holes, RS);
        const used = new Set(rings.flatMap(rg => rg.map(q => q[0] + ',' + q[1])));
        for (const m of outs) { const n_ = nds(WAY.get(m)); if (n_.length && n_[0] !== n_[n_.length - 1] && !n_.every(i => { const q = xy(i, 1); return used.has(q[0] + ',' + q[1]); })) add(t, n_.map(i => xy(i, 1)), false, holes, RS); }
      }
    }
    const PED = feats.filter(f => f.k === 'highway=pedestrian' && f.c);
    const in_ped = q => PED.some(f => inside(q, f.p) && !(f.h || []).some(h => inside(q, h)));
    let nin = 0;
    for (const f of feats) if (['highway=footway', 'highway=path', 'highway=steps'].includes(f.k) && !f.c && !f.cv && f.p.filter(in_ped).length >= .8 * f.p.length) { f.in = 1n; nin++; }
    p(`zones piétonnes : ${PED.length} ; chemins fondus dedans : ${nin} ; chemins couverts : ${feats.filter(f => f.cv).length}`);
    const NODE_WAYS_ALL = new Map(); for (const w of WAY.values()) if (tags(w).highway) for (const i of nds(w)) { if (!NODE_WAYS_ALL.has(i)) NODE_WAYS_ALL.set(i, []); NODE_WAYS_ALL.get(i).push(w); }
    const doors = [], barriers = [];
    for (const [i, t] of NTAG) if ('entrance' in t && inb(xy(i))) doors.push([...xy(i, 1), t.entrance, t.name ?? null, ...NSRC(i)]);
    for (const [i, t] of NTAG) {
      if (!['swing_gate', 'gate', 'lift_gate'].includes(t.barrier) || !inb(xy(i))) continue;
      let tx = 0.0, tz = 0.0, end = 0n;
      for (const w of NODE_WAYS_ALL.get(i) || []) { const n_ = nds(w), k = n_.indexOf(i), a = xy(n_[Math.max(0, k - 1)], 2), b = xy(n_[Math.min(n_.length - 1, k + 1)], 2), l = dist(a, b) || 1; if (!tx && !tz) { tx = pyRound((b[0] - a[0]) / l, 3); tz = pyRound((b[1] - a[1]) / l, 3); } if (k === 0 || k === n_.length - 1) end = 1n; }
      barriers.push([...xy(i, 1), t.ref ?? '', t['swing_gate:hinge'] ?? '', tx, tz, end, ...NSRC(i)]);
    }
    const NODE_WAYS = new Map(), nw_ = (i, w) => { if (!NODE_WAYS.has(i)) NODE_WAYS.set(i, []); NODE_WAYS.get(i).push(w); };
    for (const w of WAY.values()) if (tags(w).highway) { const n_ = nds(w); for (const i of n_.slice(0, 1).concat(n_.slice(-1))) nw_(i, w); for (const i of n_.slice(1, -1)) nw_(i, w); }
    const steps = [];
    for (const [wid, w] of WAY) {
      const t = tags(w), n_ = nds(w); if (t.highway !== 'steps' || n_.length < 2) continue;
      const pp = n_.map(i => xy(i, 1)); if (!pp.some(inb)) continue;
      const inc = t.incline ?? '', up = (['up', 'yes'].includes(inc) || (inc.endsWith('%') && !inc.startsWith('-'))) ? 1n : (inc === 'down' || inc.startsWith('-')) ? -1n : 0n;
      const ws = [n_[0], n_[n_.length - 1]].flatMap(i => (NODE_WAYS.get(i) || []).filter(o => o !== w && wnum(tags(o))).map(o => wnum(tags(o))));
      const wd = wnum(t) || (ws.length ? Math.min(...ws) : 0) || null;
      const s = { p: pp, up }; if (iscov(t)) s.cv = 1n; if (lvl(t) < 0) s.lv = lvl(t); if (wd) s.w = wd; const tt = {}; for (const k of ['surface', 'layer', 'level']) if (t[k]) tt[k] = t[k]; if (Object.keys(tt).length) s.t = tt; s.id = 'w' + wid; s.v = BigInt(w.v); steps.push(s);
    }
    p(`escaliers : ${steps.length} ; passerelles : ${feats.filter(f => f.br).length}`);
    const widths = [];
    for (const [wid, w] of WAY) { const t = tags(w), n_ = nds(w); if (t.highway && wnum(t) && n_.length > 1 && n_[0] !== n_[n_.length - 1]) { const pp = n_.map(i => xy(i, 1)); if (pp.some(inb)) widths.push([wnum(t), pp, 'w' + wid, BigInt(w.v)]); } }
    const res = {}; res.cps = C ? C.cpsOut : null;
    if (widths.length) res.widths = widths; if (steps.length) res.stairs = steps; if (doors.length) res.doors = doors; if (barriers.length) res.barriers = barriers;
    if (C && C.tunnels.length) res.tunnels = C.tunnels; if (C && C.inversions.length) res.inversions = C.inversions;
    res.feats = feats; res.others = others;
    // niveau OSM des voies voisines (layer sinon level, non nul ; null sans niveau) -> OSM.othersLv, parallèle à OSM.others (ordre vertical commun, docs/ref/decor.md) ; absent si aucune n'en a. Nouveauté du portage JS, non comparée à make_site.py
    if (!opt.sansNouveaux && others_lv.some(v => v !== null)) res.othersLv = others_lv.map(v => v === null ? null : Number.isInteger(v) ? BigInt(v) : v);
    res.paths = {}; for (const k of Object.keys(paths)) { try { res.paths[k] = chain_pts(paths[k]); } catch (e) { if (!(e instanceof Missing || e instanceof Stop)) throw e; skipped.paths[k] = true; warn('chemin « ' + k + ' » de la fiche non importé : ' + e.message); } }
    // niveau OSM des voies hors circuit (garage, aiguillage, rails mobiles, maintenance : clés garage, switch, moving, garA/garB, gar1…n, gS de la fiche) -> OSM.yardLv (layer sinon level, max, entier ; absent sans niveau). Nouveauté du portage JS, non comparée à make_site.py
    if (!opt.sansNouveaux) { let yl = null; for (const k of Object.keys(paths)) if (TRAIN_KEY.test(k)) for (const m of pathIds(paths[k])) { const w = WAY.get(m); if (!w) continue; const v = lvOfWay(tags(w)); if (v !== null && (yl === null || v > yl)) yl = v; } if (yl !== null) res.yardLv = BigInt(Math.trunc(yl)); }
    res.polys = {}; for (const k of Object.keys(spec.polys || {})) { const w = WAY.get(String(spec.polys[k])); if (w) res.polys[k] = nds(w).map(i => xy(i, 1)); else { skipped.polys[k] = true; warn('polygone « ' + k + ' » de la fiche absent d\'OSM : w' + spec.polys[k]); } }
    res.trees = [...NTAG].filter(([i, t]) => t.natural === 'tree' && inb(xy(i))).map(([i]) => xy(i, 1));
    // nœuds attraction=* (rendu par type, engine/noyau/types-osm.js) : un objet à un seul point ; nouveauté du portage JS, non comparée à make_site.py
    if (!opt.sansNouveaux) for (const [i, t] of NTAG) if (t.attraction && inb(xy(i))) { const f = { k: 'attraction=' + t.attraction, n: t.name ?? null, c: 0n, p: [xy(i, 1)], id: NSRC(i)[0], v: NSRC(i)[1] }, g = {}; for (const k of TKEYS) if (k in t) g[k] = t[k]; if (Object.keys(g).length) f.t = g; feats.push(f); }
    res.pois = [...NTAG].filter(([i, t]) => t.name && inb(xy(i))).map(([i, t]) => [xy(i, 1), t.name, ...NSRC(i)]);
    if (deco.length) res.deco = deco;
    const SRC = {}; SRC.track = C ? C.chain_ways.map(m => WSRC(m)) : null;
    if (others_src.length) SRC.others = others_src;
    if (Object.keys(res.paths).length) { SRC.paths = {}; for (const k of Object.keys(paths)) if (!skipped.paths[k]) SRC.paths[k] = pathIds(paths[k]).map(m => WSRC(m)); }
    if (Object.keys(res.polys).length) { SRC.polys = {}; for (const k of Object.keys(spec.polys)) if (!skipped.polys[k]) SRC.polys[k] = [WSRC(spec.polys[k])]; }
    SRC.trees = [...NTAG].filter(([i, t]) => t.natural === 'tree' && inb(xy(i))).map(([i]) => NSRC(i));
    res.src = SRC;
    // salle de contrôle nommée dans OSM (OSM.ctl, comme make_site.py)
    const CTLRX = /salle\s*de\s*contr[oô]le|control\s*room/i, ctl = [];
    const mrect = P => { let best = null; for (let k = 0; k + 1 < P.length; k++) { const ex = P[k + 1][0] - P[k][0], ez = P[k + 1][1] - P[k][1], l = hyp(ex, ez); if (l < 1e-6) continue; const ux = ex / l, uz = ez / l, a_ = P.map(q => q[0] * ux + q[1] * uz), b_ = P.map(q => -q[0] * uz + q[1] * ux); const mxa = Math.max(...a_), mna = Math.min(...a_), mxb = Math.max(...b_), mnb = Math.min(...b_), A_ = (mxa - mna) * (mxb - mnb); if (best === null || A_ < best[0]) { const ca = (mxa + mna) / 2, cb = (mxb + mnb) / 2; best = [A_, ca * ux - cb * uz, ca * uz + cb * ux, Math.atan2(uz, ux), mxa - mna, mxb - mnb]; } } return best; };
    const cpsN = C ? C.cps : (opt.oldCps || []);
    for (const [wid, w] of WAY) {
      const t = tags(w), n_ = nds(w); if (!('building' in t) || n_.length < 4 || n_[0] !== n_[n_.length - 1] || !CTLRX.test(String(t.name || '').normalize('NFC'))) continue;
      const P = n_.map(i => xy(i)); if (!P.some(inb)) continue;
      const [, cx, cz, th, a_, b_] = mrect(P);
      let tp = null; for (const c of cpsN) if (!tp || (c[0] - cx) ** 2 + (c[2] - cz) ** 2 < (tp[0] - cx) ** 2 + (tp[2] - cz) ** 2) tp = c;
      const [dx, dz] = tp ? [tp[0] - cx, tp[2] - cz] : [0.0, 1.0];
      let bc = null, bv = -Infinity; for (let k = 0; k < 4; k++) { const c = [th + k * Math.PI / 2, k % 2 === 0 ? a_ : b_, k % 2 === 0 ? b_ : a_], v = -Math.sin(c[0]) * dx + Math.cos(c[0]) * dz; if (v > bv) { bv = v; bc = c; } }
      ctl.push({ x: pyRound(cx, 2), z: pyRound(cz, 2), angle: pyRound(pmod(bc[0] * DEG + 180, 360) - 180, 1), w: pyRound(bc[1], 2), d: pyRound(bc[2], 2), name: t.name, id: 'w' + wid, v: BigInt(w.v) });
    }
    if (ctl.length) res.ctl = ctl;
    if (C) { if (C.elements.length) res.elements = C.elements; if (C.stations.length) res.stations = C.stations; if (C.ele_out.length) res.ele = C.ele_out; if (C.levels.length && !opt.sansNouveaux) res.levels = C.levels; if (!opt.sansNouveaux) res.trackNodes = C.track_nodes; }
    // OSM.attrs (D12) : valeurs par défaut des réglages de l'éditeur, renvoyables vers OSM
    const NCOL = { black: '#000000', white: '#ffffff', gray: '#808080', grey: '#808080', red: '#ff0000', maroon: '#800000', brown: '#a52a2a', orange: '#ffa500', yellow: '#ffff00', green: '#008000', blue: '#0000ff', darkgray: '#a9a9a9', lightgray: '#d3d3d3', silver: '#c0c0c0', beige: '#f5f5dc', tan: '#d2b48c' };
    const hexcol = v => { v = String(v || '').trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v)) return v; if (/^#[0-9a-f]{3}$/.test(v)) return '#' + [...v.slice(1)].map(c => c + c).join(''); return NCOL[v] || null; };
    const attr_of = (role, wid, keys, force) => {
      const w = W(wid), t = tags(w), got = {}; for (const k of keys) if (k in t) got[k] = t[k];
      if (!Object.keys(got).length && !force) return null;
      const pp = nds(w).map(i => xy(i));
      const o = { role, id: 'w' + wid, v: BigInt(w.v), l: pyRound(fsum(pp.slice(0, -1).map((q, k) => hyp(pp[k + 1][0] - q[0], pp[k + 1][1] - q[1]))), 1), t: got };
      const h = {}; for (const k of Object.keys(got)) if ((k === 'colour' || k === 'roof:colour') && hexcol(got[k])) h[k] = hexcol(got[k]); if (Object.keys(h).length) o.h = h;
      if (role === 'queue') o.p = pp.map(q => [pyRound(q[0], 1), pyRound(q[1], 1)]);
      return o;
    };
    const attrs = [], safe = f => { try { return f(); } catch (e) { if (e instanceof Missing) { warn('attribut non relu : ' + e.message); return undefined; } throw e; } };
    const QPW = (spec.queue_paths || []).flatMap(k => paths[k] == null ? [] : pathIds(paths[k]));
    for (const m of QPW) safe(() => { const t = tags(W(m)); if (t.highway && t.highway !== 'steps') attrs.push(attr_of('queue', m, ['surface', 'colour'], true)); });
    const stw = (spec.polys || {}).station ? WAY.get(String(spec.polys.station)) : null, stp = stw ? nds(stw).map(i => xy(i)) : null;
    if (stp) {
      attrs.push(attr_of('roof', String(spec.polys.station), ['roof:colour'], true));
      for (const [wid, w] of WAY) { const t = tags(w), n_ = nds(w); if (t['area:highway'] === 'footway' && t.covered === 'yes' && n_.length > 3 && n_[0] === n_[n_.length - 1]) { const P_ = n_.map(i => xy(i)); if (inside([fsum(P_.map(q => q[0])) / P_.length, fsum(P_.map(q => q[1])) / P_.length], stp)) attrs.push(attr_of('plat', wid, ['surface', 'colour']) || { role: 'plat', id: 'w' + wid, v: BigInt(w.v), t: {} }); } }
    }
    const QP = QPW.filter(m => WAY.has(m)).map(m => nds(WAY.get(m)).map(i => xy(i)));
    const dseg = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / l2)); return hyp(q[0] - a[0] - u * dx, q[1] - a[1] - u * dz); };
    const near_queue = q => QP.some(P_ => P_.slice(0, -1).some((a, k) => dseg(q, a, P_[k + 1]) < 2.0));
    for (const [wid, w] of WAY) { const t = tags(w), n_ = nds(w); if (['fence', 'handrail', 'wall'].includes(t.barrier) && n_.length && QP.length && n_.every(i => near_queue(xy(i)))) { const a = attr_of('rail', wid, ['barrier', 'material']); if (a && ('material' in a.t || a.t.barrier === 'wall')) attrs.push(a); } }
    if (C) for (const m of C.chain_ways) attrs.push(attr_of('track', m, ['colour'], true));
    if (C && !opt.sansNouveaux) for (const [m, a, b] of C.tun_ways) { const o = attr_of('tunnel', m, ['material', 'tunnel:material'], true); o.s = [a, b]; attrs.push(o); } // tunnels de voie : matière (#74)
    if (attrs.length) res.attrs = attrs;
    for (const k of spec.skip || []) delete res[k];
    if (opt.sansNouveaux) for (const f of feats) delete f.t;
    return { res, ok: { circuit: !!C }, skipped, warnings, log };
  }
  class Missing extends Error { constructor(m) { super('tronçon w' + m + ' absent de l\'extrait OSM (supprimé ou hors zone)'); } }
  class Stop extends Error { }

  // ── Réimport sélectif : fichier actuel (texte) + résultat de build, catégories choisies -> nouvel objet ; ce qui n'est pas choisi reste au caractère près ──
  const fkeys = list => { const seen = {}; return list.map(f => { const b = (f.id || '') + '|' + f.k; seen[b] = (seen[b] || 0) + 1; return b + '|' + seen[b]; }); };
  function merge(oldText, B, cats) {
    const sel = {}; for (const [c] of CATS) sel[c] = !!(cats ? cats.includes(c) : true);
    const N = B.res, circOK = B.ok.circuit;
    const full = CATS.every(([c]) => sel[c]) && circOK && !Object.keys(B.skipped.paths).length && !Object.keys(B.skipped.polys).length;
    if (!oldText) { if (!circOK) throw new Error('premier import impossible sans circuit'); return N; }
    if (full) return N;
    const O = parseData(oldText), out = {}, use = c => sel[c] && (c !== 'circuit' || circOK);
    const order = Object.keys(N).concat(Object.keys(O).filter(k => !(k in N)));
    for (const k of order) {
      const c = KEYCAT[k];
      if (k === 'feats') out.feats = mergeFeats(O.feats || [], N.feats || [], use);
      else if (k === 'src') { const s = {}, os = O.src || {}, ns = N.src || {}; for (const q of Object.keys(ns).concat(Object.keys(os).filter(q => !(q in ns)))) { const cc = SRCCAT[q]; let v = cc && use(cc) && ns[q] != null ? ns[q] : os[q]; if (q === 'paths' || q === 'polys') v = mergeDict(os[q], ns[q], use(cc), B.skipped[q]); if (v !== undefined && v !== null) s[q] = v; } out.src = s; }
      else if (k === 'paths' || k === 'polys') { const v = mergeDict(O[k], N[k], use(c), B.skipped[k]); if (v !== undefined) out[k] = v; }
      else if (k === 'attrs') { if (use('tags')) { const tr = circOK ? (N.attrs || []) : (N.attrs || []).concat((O.attrs || []).filter(a => a.role === 'track')); if (tr.length) out.attrs = tr; } else if (O.attrs) out.attrs = O.attrs; }
      else if (!c) { if (k in O) out[k] = O[k]; else out[k] = N[k]; }
      else if (use(c)) { if (k in N && N[k] !== null) out[k] = N[k]; }
      else if (k in O) out[k] = O[k];
    }
    // ordre des clés : celui du fichier actuel pour les clés gardées (diff minimal), nouvelles clés à leur place d'origine
    const res = {}; for (const k of Object.keys(O)) if (k in out) res[k] = out[k]; for (const k of Object.keys(out)) if (!(k in res)) res[k] = out[k];
    return res;
  }
  function mergeDict(o, n, use, skip) { if (!use) return o; if (n === undefined && !(skip && Object.keys(skip).length)) return undefined; const r = {}; for (const k of Object.keys(n || {}).concat(Object.keys(o || {}).filter(k => !(k in (n || {}))))) { if (skip && skip[k] && o && k in o) r[k] = o[k]; else if (n && k in n) r[k] = n[k]; } return r; }
  function mergeFeats(OF, NF, use) { // objets gardés tels quels (catégorie non choisie), remplacés (choisie, étiquettes f.t comprises), ajoutés
    const ok = fkeys(OF), nk = fkeys(NF), nby = new Map(nk.map((k, i) => [k, NF[i]])), seen = new Set(), out = [];
    OF.forEach((f, i) => { const n = nby.get(ok[i]); if (!use(catOfFeat(f.k))) out.push(f); else if (n) { out.push(n); seen.add(ok[i]); } });
    NF.forEach((f, i) => { if (use(catOfFeat(f.k)) && !seen.has(nk[i])) out.push(f); });
    return out;
  }

  // ── Libellés lisibles de l'aperçu : nature de l'objet, étiquettes, géométrie ──
  const MAT = { steel: 'acier', metal: 'métal', concrete: 'béton', wood: 'bois', brick: 'brique', stone: 'pierre' };
  const NAT = { 'man_made=structure': 'Structure', 'man_made=tunnel': 'Tunnel', 'man_made=pier': 'Ponton', 'man_made=excavation': 'Tranchée', 'railway=platform': 'Quai', 'highway=footway': 'Chemin', 'highway=path': 'Chemin', 'highway=steps': 'Escalier',
    'highway=pedestrian': 'Zone piétonne', 'highway=service': 'Voie de service', 'natural=water': 'Eau', 'waterway=canal': 'Canal', 'waterway=stream': 'Cours d\'eau', 'waterway=river': 'Cours d\'eau', 'building=roof': 'Toit', 'landuse=grass': 'Pelouse', 'landuse=forest': 'Forêt',
    'natural=wood': 'Bois', 'natural=scrub': 'Broussailles', 'natural=rock': 'Rocher', 'barrier=wall': 'Mur', 'barrier=hedge': 'Haie', 'barrier=fence': 'Clôture', 'amenity=parking': 'Parking' };
  function nature(f) { const k = f.k || '', m = f.t && MAT[f.t.material], b = NAT[k] || (/^building/.test(k) ? 'Bâtiment' : /^highway=/.test(k) ? 'Chemin' : /^waterway=/.test(k) ? 'Cours d\'eau' : /^landuse=/.test(k) ? 'Zone' : /^railway=/.test(k) ? 'Voie ferrée' : k || 'Objet');
    return b + (m && /^man_made=(structure|pier)$/.test(k) ? ' en ' + m : ''); }
  const FLAG = { n: 'nom', c: 'zone fermée', cv: 'couvert', lv: 'niveau', bh: 'hauteur du bâtiment', br: 'passerelle', w: 'largeur', in: 'fondu dans une zone piétonne' };
  const val = v => v === undefined || v === null ? '—' : typeof v === 'object' ? dumps(v) : String(v).replace(/\.0$/, '');
  const flat = p => Array.isArray(p) && Array.isArray(p[0]) && Array.isArray(p[0][0]) ? p.flat() : (p || []);
  function geomDiff(o, f) { const a = flat(o.p), b = flat(f.p); if (dumps(o.p) === dumps(f.p) && dumps(o.h) === dumps(f.h)) return null;
    if (a.length !== b.length) return 'tracé modifié : ' + a.length + ' → ' + b.length + ' points';
    let m = 0; a.forEach((q, i) => { m = Math.max(m, Math.hypot(q[0] - b[i][0], q[1] - b[i][1])); });
    return m > 0 ? 'déplacé de ' + (m < .05 ? 'moins de 0,1' : (Math.round(m * 10) / 10).toString().replace('.', ',')) + ' m au plus' : 'hauteurs modifiées'; }
  function featDiff(o, f) { const d = [], g = geomDiff(o, f); if (g) d.push(g);
    for (const q of ['n', 'c', 'cv', 'lv', 'bh', 'br', 'w', 'in']) if (dumps(o[q]) !== dumps(f[q])) d.push(q === 'n' ? 'nom ' + val(o.n) + ' → ' + val(f.n) : FLAG[q] + ' : ' + val(o[q]) + ' → ' + val(f[q]));
    const ot = o.t || {}, ft = f.t || {}; for (const q of [...new Set(Object.keys(ot).concat(Object.keys(ft)))].sort()) if (dumps(ot[q]) !== dumps(ft[q])) d.push(q + ' : ' + val(ot[q]) + ' → ' + val(ft[q]));
    if (dumps(o.v) !== dumps(f.v)) d.push('version ' + val(o.v) + ' → ' + val(f.v)); return d; }

  // ── Aperçu lisible avant / après, par catégorie ──
  function summary(oldText, newRes) {
    const O = oldText ? parseData(oldText) : {}, N = newRes, out = {}; for (const [c, l] of CATS) out[c] = { label: l, changes: [] };
    const S = v => dumps(v), nm = f => nature(f) + ' ' + (f.id || '?') + (f.n ? ' « ' + f.n + ' »' : '');
    const of = O.feats || [], nf = N.feats || [], ok = fkeys(of), nk = fkeys(nf), ob = new Map(ok.map((k, i) => [k, of[i]])), nb = new Map(nk.map((k, i) => [k, nf[i]]));
    for (const [k, f] of nb) { const c = catOfFeat(f.k), o = ob.get(k); if (!o) { out[c].changes.push('+ ' + nm(f)); continue; }
      const d = featDiff(o, f); if (d.length) out[c].changes.push('~ ' + nm(f) + ' : ' + d.join(', ')); }
    for (const [k, f] of ob) if (!nb.has(k)) out[catOfFeat(f.k)].changes.push('- ' + nm(f));
    const byId = (key, idOf, cat, label) => { const a = new Map((O[key] || []).map(x => [idOf(x), x])), b = new Map((N[key] || []).map(x => [idOf(x), x]));
      for (const [i, x] of b) { const y = a.get(i); if (!y) out[cat].changes.push('+ ' + label + ' ' + i); else if (S(x) !== S(y)) out[cat].changes.push('~ ' + label + ' ' + i); }
      for (const i of a.keys()) if (!b.has(i)) out[cat].changes.push('- ' + label + ' ' + i); };
    byId('stairs', x => x.id, 'chemins', 'escalier'); byId('doors', x => x[x.length - 2], 'chemins', 'entrée'); byId('barriers', x => x[x.length - 2], 'chemins', 'barrière OSM');
    byId('widths', x => x[2], 'chemins', 'largeur de chemin'); byId('pois', x => x[x.length - 2], 'decor', 'point nommé'); byId('ctl', x => x.id, 'batiments', 'salle nommée'); byId('deco', x => x.id, 'circuit', 'voie décorative');
    byId('attrs', x => x.role + ' ' + x.id, 'tags', 'attribut');
    for (const k of ['paths', 'polys']) { const a = O[k] || {}, b = N[k] || {}; for (const q of new Set(Object.keys(a).concat(Object.keys(b)))) if (S(a[q]) !== S(b[q])) out[KEYCAT[k]].changes.push((!(q in a) ? '+ ' : !(q in b) ? '- ' : '~ ') + (k === 'paths' ? 'chemin ' : 'polygone ') + q); }
    if (S(O.trees) !== S(N.trees)) out.decor.changes.push('~ arbres : ' + (O.trees || []).length + ' → ' + (N.trees || []).length);
    if (S(O.others) !== S(N.others)) out.circuit.changes.push('~ voies voisines : ' + (O.others || []).length + ' → ' + (N.others || []).length);
    if (S(O.cps) !== S(N.cps)) { const rp = c => { const m = {}; (c || []).forEach((r, i) => r.slice(4).forEach(n => { m[n] = i; })); return m; }, a = rp(O.cps), b = rp(N.cps);
      const mv = [...new Set(Object.keys(a).concat(Object.keys(b)))].filter(n => a[n] !== b[n]).map(n => n + (n in a ? '' : ' (nouveau)') + (n in b ? '' : ' (retiré)'));
      out.circuit.changes.push('~ tracé : ' + (O.cps || []).length + ' → ' + (N.cps || []).length + ' points de contrôle' + (mv.length ? ' ; repères déplacés : ' + mv.join(', ') : '')); }
    const LBL = { tunnels: 'tunnels de la voie', inversions: 'inversions', elements: 'éléments de la voie', stations: 'gares', ele: 'profil de hauteur', levels: 'niveaux de la voie' };
    for (const k of ['tunnels', 'inversions', 'elements', 'stations', 'ele', 'levels']) if (S(O[k]) !== S(N[k])) out.circuit.changes.push('~ ' + LBL[k] + ' modifiés : ' + (O[k] ? (Array.isArray(O[k]) ? O[k].length + ' entrée(s)' : 'présents') : 'absents') + ' → ' + (N[k] ? (Array.isArray(N[k]) ? N[k].length + ' entrée(s)' : 'présents') : 'absents'));
    if (S(O.othersLv) !== S(N.othersLv)) { const f = L => L ? L.map(v => v == null ? '—' : String(v)).join(', ') : '—'; out.circuit.changes.push('~ Niveaux des voies voisines : ' + f(O.othersLv) + ' → ' + f(N.othersLv)); }
    if (S(O.yardLv) !== S(N.yardLv)) out.circuit.changes.push('~ Niveau des voies de garage : ' + (O.yardLv == null ? '—' : O.yardLv) + ' → ' + (N.yardLv == null ? '—' : N.yardLv));
    return out;
  }
  function counts(res) { const c = {}; for (const k of ['cps', 'feats', 'others', 'stairs', 'doors', 'barriers', 'widths', 'trees', 'pois', 'tunnels', 'attrs', 'deco', 'levels']) if (Array.isArray(res[k])) c[k] = res[k].length; c.paths = Object.keys(res.paths || {}).length; c.tags = (res.feats || []).filter(f => f.t).length; return c; }

  // ── Téléchargement (navigateur) : zone de la fiche + marge, découpée en tuiles ; objets incomplets relus un par un ──
  const MARGE = 60, TUILE = 0.01; // m autour de la zone de la fiche (ESTIMÉ) ; côté maxi d'une tuile en degrés (limite de taille de l'API /map)
  function plan(spec) {
    let bb = spec.osm_bbox; // [ouest, sud, est, nord] en degrés, facultatif dans la fiche
    if (!bb) { const [lat0, lon0] = spec.origin, kx = 111320 * Math.cos(lat0 * RAD), [x0, x1, z0, z1] = spec.bbox; bb = [lon0 + (x0 - MARGE) / kx, lat0 - (z1 + MARGE) / 111320, lon0 + (x1 + MARGE) / kx, lat0 - (z0 - MARGE) / 111320]; }
    const r7 = v => Math.round(v * 1e7) / 1e7, nx = Math.max(1, Math.ceil((bb[2] - bb[0]) / TUILE)), ny = Math.max(1, Math.ceil((bb[3] - bb[1]) / TUILE)), tiles = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) tiles.push([bb[0] + (bb[2] - bb[0]) * i / nx, bb[1] + (bb[3] - bb[1]) * j / ny, bb[0] + (bb[2] - bb[0]) * (i + 1) / nx, bb[1] + (bb[3] - bb[1]) * (j + 1) / ny].map(r7));
    return { bbox: bb.map(r7), urls: tiles.map(t => '/api/0.6/map.json?bbox=' + t.join(',')) };
  }
  // ── Files, sorties et autres chemins de la relation type=site (osmrides#54, tranche « files secondaires », docs/ref/import-osm.md) ──
  // Entrée C : { MW (tronçons membres), WAY, NTAG, nd, pxz }. Sortie : { paths, queue_paths, notes, warnings, questions, todo }.
  // Réseau = tronçons membres `highway=*` reliés par des nœuds communs (composantes). Composante qui touche entrance=main = file (la plus longue = principale `queue`, les autres = files
  // secondaires ou accès alternatifs `queue2`…, ESTIMÉ), entrance=exit = sortie(s) `exit`, `exit2`…, ni l'un ni l'autre = chemin `path…` ou escalier isolé `stair…`.
  // Dans une file, les tronçons bout à bout forment une chaîne ; les chaînes qui partent de la principale ou la rejoignent sont rangées par distance de leur raccord au départ de la principale.
  // Le moteur déduit lui-même boucles et raccourcis des nœuds communs (engine/noyau/personnes.js, deduceParts) : la fiche n'a qu'à lister tous les tronçons de la file (`queue_paths`).
  // Ambigu = question (liste de choix, la première est appliquée par défaut) ou avertissement : jamais silencieux. o : { skipBridge, keepSteps } (ensembles d'id) = choix des questions (réponses alternatives).
  const GAP = 10; // m : écart maxi entre deux composantes pour signaler un raccord manquant (ESTIMÉ)
  function deduceQueues(C, o) {
    o = o || {}; const { MW, WAY, NTAG, nd, pxz } = C, skipB = o.skipBridge || new Set(), keepS = o.keepSteps || new Set();
    const R = { paths: {}, queue_paths: [], notes: [], warnings: [], questions: [], todo: [] }, ow = m => WAY.get(m).t.oneway, hw = m => WAY.get(m).t.highway, last = a => a[a.length - 1];
    const dist = (a, b) => Math.hypot(pxz(a)[0] - pxz(b)[0], pxz(a)[1] - pxz(b)[1]), plen = m => { const n = nd(m); let l = 0; for (let k = 1; k < n.length; k++) l += dist(n[k - 1], n[k]); return l; };
    let ids = [...new Set(MW)].filter(m => hw(m) && !WAY.get(m).t.roller_coaster && nd(m).length > 1);
    const group = list => { const p = new Map(), f = x => { while (p.get(x) !== x) { p.set(x, p.get(p.get(x))); x = p.get(x); } return x; };
      for (const m of list) { const n = nd(m); for (const q of n) if (!p.has(q)) p.set(q, q); for (let k = 1; k < n.length; k++) p.set(f(n[k]), f(n[0])); }
      const g = new Map(); for (const m of list) { const r = f(nd(m)[0]); if (!g.has(r)) g.set(r, []); g.get(r).push(m); } return [...g.values()]; };
    const describe = ws => { const ns = new Set(ws.flatMap(nd)), tg = v => [...ns].filter(i => (NTAG.get(i) || {}).entrance === v); return { ws, ns, main: tg('main'), exit: tg('exit'), len: ws.reduce((a, m) => a + plen(m), 0) }; };
    // chemins à sens unique hors relation qui relient deux composantes dont l'une touche entrance=main (et aucune entrance=exit) : tronçon manquant de la relation (file coupée dans OSM)
    let comps = group(ids).map(describe); const bridges = [];
    for (let again = true; again;) { again = false;
      for (const [m, w] of WAY) { if (ids.includes(m) || !w.t.highway || w.t.roller_coaster || w.t.oneway !== 'yes' || !['footway', 'steps', 'path'].includes(w.t.highway) || w.nd.length < 2) continue;
        const a = comps.find(c => c.ns.has(w.nd[0])), b = comps.find(c => c.ns.has(last(w.nd)));
        if (a && b && a !== b && !a.exit.length && !b.exit.length && (a.main.length || b.main.length)) { if (!bridges.includes(m)) bridges.push(m); if (!skipB.has(m)) { ids = ids.concat(m); comps = group(ids).map(describe); again = true; break; } } } }
    const rank = m => MW.indexOf(m), bymem = (a, b) => rank(a.ws[0]) - rank(b.ws[0]);
    const fileC = comps.filter(c => c.main.length).sort((a, b) => b.len - a.len), exitC = comps.filter(c => c.exit.length && !c.main.length).sort(bymem), otherC = comps.filter(c => !c.main.length && !c.exit.length).sort(bymem);
    const keys = new Set(), key = base => { let k = base, n = 1; while (keys.has(k)) k = base + (++n); keys.add(k); return k; }, put = (k, ch) => { R.paths[k] = ch.length === 1 ? Number(ch[0]) : ch.map(Number); };
    const chainsOf = ws => { const starts = new Map(), cnt = new Map(), bump = (q, v) => cnt.set(q, (cnt.get(q) || 0) + v);
      for (const m of ws) { const n = nd(m); if (!starts.has(n[0])) starts.set(n[0], []); starts.get(n[0]).push(m); bump(n[0], 1); bump(last(n), 1); for (let k = 1; k < n.length - 1; k++) bump(n[k], 2); }
      const nextOf = new Map(), hasPrev = new Set(); for (const m of ws) { const x = last(nd(m)), s = starts.get(x); if (s && s.length === 1 && cnt.get(x) === 2 && s[0] !== m) { nextOf.set(m, s[0]); hasPrev.add(s[0]); } }
      const seen = new Set(), out = [], run = h => { const ch = []; for (let m = h; m && !seen.has(m); m = nextOf.get(m)) { seen.add(m); ch.push(m); } return ch; };
      for (const m of ws) if (!hasPrev.has(m)) out.push(run(m)); for (const m of ws) if (!seen.has(m)) out.push(run(m)); return out; };
    // files
    fileC.forEach((c, ci) => {
      const sink = x => !c.ws.some(m => nd(m)[0] === x), stairs = [];
      const hasMain = ch => ch.some(m => nd(m).some(i => c.main.includes(i))), endsMain = ch => c.main.includes(last(nd(last(ch)))), mainish = new Map(); // porteuse de la porte : jugée avant retrait de l'escalier terminal
      const chains = chainsOf(c.ws).map(ch => { const l = last(ch), keep = r => { mainish.set(r, [hasMain(ch), endsMain(ch)]); return r; }; if (ch.length > 1 && hw(l) === 'steps' && sink(last(nd(l))) && nd(l).some(i => c.main.includes(i))) {
          R.questions.push({ id: 'stair:' + l, way: l, text: 'L\'escalier w' + l + ' termine la file et porte entrance=main : l\'écarter de la file (escalier de la gare, comme Zeus) ou le compter dans la file ?', choices: [{ label: 'escalier à part (`stair`), hors de la file' }, { label: 'escalier compris dans la file' }] });
          if (!keepS.has(l)) { stairs.push(l); return keep(ch.slice(0, -1)); } } return keep(ch); });
      const cand = chains.filter(ch => mainish.get(ch)[0]);
      const pri = cand.filter(ch => mainish.get(ch)[1]).concat(cand, chains)[0], prN = new Map(); let acc = 0;
      for (const m of pri) { const n = nd(m); n.forEach((q, k) => { if (!prN.has(q)) prN.set(q, acc + n.slice(1, k + 1).reduce((a, x, j) => a + dist(n[j], x), 0)); }); acc += plen(m); }
      const at = ch => Math.min(Infinity, ...ch.flatMap(nd).filter(q => prN.has(q)).map(q => prN.get(q)));
      const sec = chains.filter(ch => ch !== pri).map(ch => ({ ch, at: at(ch) })).sort((a, b) => a.at - b.at || rank(a.ch[0]) - rank(b.ch[0]));
      const k0 = key('queue'); put(k0, pri); R.queue_paths.push(k0);
      R.notes.push((ci ? 'file secondaire (accès alternatif) ' : 'file principale ') + k0 + ' : ' + pri.map(m => 'w' + m).join('+') + ' (composante de ' + Math.round(c.len) + ' m)');
      for (const s of sec) { const k = key('queue'); put(k, s.ch); R.queue_paths.push(k); R.notes.push('branche de file (boucle, raccourci ou amont) ' + k + ' : ' + s.ch.map(m => 'w' + m).join('+') + (isFinite(s.at) ? ', raccordée à ' + Math.round(s.at) + ' m du départ de ' + k0 : ', sans nœud commun avec ' + k0 + ' (même composante)')); }
      for (const m of stairs) put(key('stair'), [m]);
      if (c.main.length > 1) R.warnings.push('composante de file avec ' + c.main.length + ' nœuds entrance=main (n' + c.main.join(', n') + ') : la porte de la gare n\'est pas déduite (le moteur prend le nœud de file le plus proche d\'une entrée)');
      const nofl = c.ws.filter(m => ow(m) !== 'yes'); if (nofl.length) R.warnings.push('tronçons de file sans oneway=yes (sens du dessin pris) : ' + nofl.map(m => 'w' + m).join(', '));
      for (const m of c.ws) if (ow(m) === '-1') R.warnings.push('w' + m + ' : oneway=-1, à retourner dans OSM (la fiche suppose le sens du dessin)');
      const entry = new Set(chains.map(ch => nd(ch[0])[0]).filter(q => !c.main.includes(q))), free = [];
      for (const [m, w] of WAY) if (w.t.highway && !w.t.roller_coaster && !ids.includes(m) && !bridges.includes(m) && w.nd.some(q => entry.has(q))) free.push(m);
      if (free.length) R.warnings.push('chemins hors relation qui touchent un début de file de ' + k0 + ' (raccord d\'entrée possible, non pris) : ' + free.map(m => 'w' + m).join(', '));
    });
    if (fileC.length > 1) R.warnings.push(fileC.length + ' files séparées (chacune avec son nœud entrance=main) : la plus longue est la principale (ESTIMÉ), les autres sont secondaires ou des accès alternatifs');
    for (const m of bridges) { if (!skipB.has(m)) R.notes.push('w' + m + ' : tronçon à sens unique hors relation qui relie deux morceaux de file, compris dans la file');
      R.questions.push({ id: 'bridge:' + m, way: m, text: 'Le tronçon w' + m + ' (hors relation) relie deux morceaux de file : le compter dans la file ?', choices: [{ label: 'oui, relier les morceaux' }, { label: 'non, laisser les morceaux séparés' }] }); }
    if (!R.queue_paths.length) R.todo.push('aucune file : pas de composante de chemins qui touche un nœud entrance=main');
    // sorties
    exitC.forEach(c => { for (const ch of chainsOf(c.ws)) { const k = key('exit'); put(k, ch); R.notes.push('sortie ' + k + ' : ' + ch.map(m => 'w' + m).join('+') + ' depuis n' + c.exit.join(', n')); }
      if (c.ws.some(m => ow(m) !== 'yes')) R.notes.push('sortie sans oneway=yes sur certains tronçons (sens du dessin pris)'); });
    if (exitC.length > 1) R.warnings.push(exitC.length + ' sorties séparées (entrance=exit) rangées dans l\'ordre de la relation (`exit`, `exit2`…) ; les queues de sortie (SITE.exit.tails, vers la zone piétonne) restent au jeu');
    if (!exitC.length) R.todo.push('aucune sortie : pas de composante de chemins qui touche un nœud entrance=exit');
    for (const c of otherC) for (const ch of chainsOf(c.ws)) put(key(ch.every(m => hw(m) === 'steps') ? 'stair' : 'path'), ch);
    // raccords manquants : extrémités de deux composantes (dont une file) à moins de GAP m sans nœud commun
    const all = fileC.concat(exitC, otherC), ends = c => c.ws.flatMap(m => [nd(m)[0], last(nd(m))]);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { if ((!fileC.includes(all[i]) && !fileC.includes(all[j])) || exitC.includes(all[i]) || exitC.includes(all[j])) continue; let best = null; /* sortie écartée : proche de la file par construction (porte de la gare) */
      for (const a of ends(all[i])) for (const b of ends(all[j])) { const d = dist(a, b); if (d < GAP && (!best || d < best[0])) best = [d, a, b]; }
      const nm = c => [...new Set(c.ws.map(m => Object.keys(R.paths).find(k => [].concat(R.paths[k]).map(String).includes(m))).filter(Boolean))].join('+');
      if (best) R.warnings.push('écart de ' + best[0].toFixed(1).replace('.', ',') + ' m entre ' + nm(all[i]) + ' et ' + nm(all[j]) + ' sans nœud commun (n' + best[1] + ', n' + best[2] + ') : raccord absent d\'OSM (file coupée ?), morceaux gardés séparés ; à relier dans OSM'); }
    if (!o.noAlt) for (const q of R.questions) { // réponses du 2e choix = écart avec la fiche par défaut (clé nulle = retirée par withAnswers)
      const o2 = { noAlt: true, skipBridge: new Set(skipB), keepSteps: new Set(keepS) }; (q.id.startsWith('bridge:') ? o2.skipBridge : o2.keepSteps).add(q.way);
      const A = deduceQueues(C, o2), ans = { paths: {}, queue_paths: A.queue_paths };
      for (const k of new Set(Object.keys(R.paths).concat(Object.keys(A.paths)))) if (JSON.stringify(R.paths[k]) !== JSON.stringify(A.paths[k])) ans.paths[k] = A.paths[k] == null ? null : A.paths[k];
      q.choices[0].answers = {}; q.choices[1].answers = ans; q.default = 0; }
    return R;
  }
  // ── Profil déduit de « ele » (osmrides#54) ──
  // Nœuds de voie du circuit (ordre de la voie, départ au début du tronçon de gare) : « ele » (m, altitude) sinon « height » (m, au-dessus du sol) ; rien d'autre n'est lu comme hauteur.
  // Hauteur du profil = relative à la gare (médiane des valeurs des nœuds du tronçon de gare), format de GAME.profile / OSM.cps : [[s, h], …], s = abscisse sur le circuit (m).
  // Entre deux nœuds relevés, le profil interpole (ESTIMÉ, signalé) ; sans valeur exploitable : null (l'appelant garde le profil plat « à confirmer »). Rien n'est inventé : pas de référence de gare = pas de profil.
  function profileFromEle(chain, startNodes, NTAG, pxz, track, WAY) {
    const num = x => { if (x == null) return null; const v = parseFloat(String(x).replace(/,/g, '.').replace(/m/g, '').trim()); return isFinite(v) ? v : null; };
    const pts = chain.slice(0, -1).map(pxz), N = pts.length, cum = [0];
    for (let i = 0; i < N; i++) cum.push(cum[i] + Math.hypot(pts[(i + 1) % N][0] - pts[i][0], pts[(i + 1) % N][1] - pts[i][1]));
    const L = cum[N];
    let key = 'ele'; if (!chain.some(i => num((NTAG.get(i) || {}).ele) != null)) key = 'height';
    const val = i => num((NTAG.get(i) || {})[key]);
    const rel = startNodes.map(val).filter(v => v != null).sort((a, b) => a - b);
    const have = []; for (let i = 0; i < N; i++) { const v = val(chain[i]); if (v != null) have.push(i); }
    const out = { notes: [], todo: [] };
    if (!have.length) return null;
    if (!rel.length) { out.todo.push('« ' + key + ' » présent sur ' + have.length + ' nœud(s) de voie mais aucun sur la gare : pas de référence, profil laissé plat (à confirmer)'); return out; }
    const ref = rel[rel.length >> 1], r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100, P = [];
    for (const i of have) { const s = r1(cum[i]); if (!P.length || s - P[P.length - 1][0] >= 0.5) P.push([s, r2(val(chain[i]) - ref)]); }
    if (P.length < 2 || P.every(q => q[1] === P[0][1])) { out.todo.push('« ' + key + ' » : ' + have.length + ' nœud(s) de voie, tous à la hauteur de la gare : profil laissé plat (à confirmer)'); return out; }
    if (P[0][0] > 0.5) P.unshift([0, P[P.length - 1][1]]); // départ non relevé : prolonge la dernière valeur (ESTIMÉ)
    if (L - P[P.length - 1][0] > 0.5) P.push([r1(L), P[0][1]]);  // fermeture du circuit : retour à la valeur du départ (périodique)
    const gaps = []; let a = null; // nœuds sans valeur : interpolés, ESTIMÉ
    for (let i = 0; i <= N; i++) { const miss = i < N && val(chain[i]) == null; if (miss && a == null) a = i; if (!miss && a != null) { gaps.push([r1(cum[a]), r1(cum[i])]); a = null; } }
    const lay = track.filter(m => { const l = parseFloat((WAY.get(m).t || {}).layer); return l < 0; });
    out.profile = P;
    out.notes.push('profil en hauteur : ' + have.length + ' nœud(s) de voie avec « ' + key + ' » (hauteurs relatives à la gare, médiane ' + ref + ' m sur ' + rel.length + ' nœud(s))');
    if (gaps.length) out.todo.push('profil ESTIMÉ (interpolé) hors nœuds relevés, s = ' + gaps.slice(0, 6).map(g => g[0] + '..' + g[1]).join(', ') + (gaps.length > 6 ? ', … (' + gaps.length + ' zones)' : '') + ' ; à régler dans l\'éditeur (Hauteurs du circuit)');
    if (lay.length) out.todo.push('tronçons en layer < 0 (' + lay.map(m => 'w' + m).join(', ') + ') : la profondeur vient de « ' + key + ' » seulement ; sans valeur sous le sol, à régler dans l\'éditeur');
    out.level = 0; out.flat = [0, Math.ceil(L)];
    return out;
  }
  // ── Fiche d'import déduite de la relation type=site (osmrides#54, docs/ref/import-osm.md) ──
  // Entrée : extrait qui contient la relation et ses membres (relation/<id>/full.json). Sortie : { spec, site, notes, todo }.
  // spec = fiche complète (même forme que tools/specs/<el>.json) ; notes = ce qui a été déduit ; todo = ce que l'utilisateur confirme (profil, repères forcés, zones keep, figures, physique, skip).
  function deduceSpec(input, opt) {
    opt = opt || {};
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements([input]);
    const { NODE, NTAG, WAY, RELS } = index(els), notes = [], todo = [];
    const sites = RELS.filter(r => r.t.type === 'site' && r.mem.some(m => m.type === 'way' && WAY.has(m.ref) && WAY.get(m.ref).t.roller_coaster === 'track'));
    const named = opt.rel != null ? sites.filter(r => r.id === String(opt.rel)) : sites;
    if (!named.length) throw new Error(opt.rel != null ? 'relation type=site ' + opt.rel + ' absente de l\'extrait, ou sans tronçon roller_coaster=track' : 'aucune relation type=site avec des tronçons roller_coaster=track dans l\'extrait');
    if (named.length > 1) throw new Error('plusieurs relations type=site : ' + named.map(r => 'r' + r.id + ' « ' + (r.t.name || '?') + ' »').join(', ') + ' (en choisir une)');
    const site = named[0], MW = site.mem.filter(m => m.type === 'way' && WAY.has(m.ref)).map(m => m.ref), nd = id => WAY.get(id).nd.filter(r => NODE.has(r));
    const rc = MW.filter(m => WAY.get(m).t.roller_coaster === 'track' && nd(m).length > 1);
    // gare = tronçon roller_coaster:track=station (le premier de la relation) ; circuit = plus long cycle de tronçons membres qui la traverse
    const stations = rc.filter(m => WAY.get(m).t['roller_coaster:track'] === 'station');
    if (!stations.length) throw new Error('relation r' + site.id + ' : aucun tronçon roller_coaster:track=station parmi les membres');
    if (stations.length > 1) todo.push('plusieurs tronçons de gare (' + stations.map(m => 'w' + m).join(', ') + ') : w' + stations[0] + ' pris comme départ');
    const start = stations[0], ends = new Map(), push = (k, v) => { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(v); };
    for (const m of rc) { const n = nd(m); push(n[0], m); push(n[n.length - 1], m); }
    let best = null, steps = 0; // le sens du circuit est celui du tronçon de gare dans OSM
    const n0 = nd(start), first = n0[0], dfs = (last, used, order) => {
      if (++steps > 50000) return;
      if (last === first && order.length > 1) { if (!best || order.length > best.length) best = order.slice(); return; }
      for (const m of ends.get(last) || []) {
        if (used.has(m)) continue; const n = nd(m), nx = n[0] === last ? n[n.length - 1] : n[0];
        used.add(m); order.push(m); dfs(nx, used, order); order.pop(); used.delete(m);
      }
    };
    dfs(n0[n0.length - 1], new Set([start]), [start]);
    if (!best) throw new Error('relation r' + site.id + ' : les tronçons roller_coaster=track membres ne forment pas un circuit fermé autour de la gare w' + start);
    const track = best, off = rc.filter(m => !track.includes(m));
    if (off.length) notes.push('tronçons de voie membres hors circuit (voies décoratives ou de garage, lues par les règles génériques) : ' + off.map(m => 'w' + m).join(', '));
    // origine et zone : emprise du circuit, des chemins et de la gare ; marge de 80 m (ESTIMÉ)
    let cb = [Infinity, Infinity, -Infinity, -Infinity]; for (const m of track) for (const i of nd(m)) { const q = NODE.get(i); cb = [Math.min(cb[0], q.la), Math.min(cb[1], q.lo), Math.max(cb[2], q.la), Math.max(cb[3], q.lo)]; }
    const r6 = x => Math.round(x * 1e6) / 1e6, lat0 = opt.origin ? opt.origin[0] : r6((cb[0] + cb[2]) / 2), lon0 = opt.origin ? opt.origin[1] : r6((cb[1] + cb[3]) / 2), kx = 111320 * Math.cos(lat0 * RAD);
    const pxz = i => { const q = NODE.get(i); return [(q.lo - lon0) * kx, -(q.la - lat0) * 111320]; };
    const spec = { origin: [lat0, lon0], track_ways: track.map(Number), start_way: Number(start) };
    // gare : plus petit bâtiment fermé qui contient le milieu du tronçon de gare
    const sn = nd(start), mid = pxz(sn[sn.length >> 1]), inside = (pt, P) => { let c = false, j = P.length - 1; for (let i = 0; i < P.length; i++) { if ((P[i][1] > pt[1]) !== (P[j][1] > pt[1]) && pt[0] < (P[j][0] - P[i][0]) * (pt[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; j = i; } return c; };
    const area = P => Math.abs(P.reduce((a, q, i) => a + q[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * q[1], 0) / 2);
    let st = null; for (const [id, w] of WAY) { if (!('building' in w.t) || w.nd.length < 4 || w.nd[0] !== w.nd[w.nd.length - 1] || w.nd.some(r => !NODE.has(r))) continue; const P = w.nd.map(pxz); if (inside(mid, P)) { const a = area(P); if (!st || a < st[1]) st = [id, a]; } }
    if (st) { spec.polys = { station: Number(st[0]) }; notes.push('bâtiment de la gare : w' + st[0]); } else todo.push('aucun bâtiment ne contient la gare : fiche sans polys.station');
    // chemins : composantes de tronçons highway membres (files, sorties, autres) — deduceQueues
    const Q = deduceQueues({ MW, WAY, NTAG, nd, pxz }), paths = Q.paths, warnings = Q.warnings, questions = Q.questions;
    notes.push(...Q.notes); todo.push(...Q.todo);
    if (Object.keys(paths).length) spec.paths = paths;
    if (Q.queue_paths.length) spec.queue_paths = Q.queue_paths;
    const Y = deduceYard({ WAY, NTAG, MW, track, nd, pxz, spec, paths, notes, todo }); if (Object.keys(paths).length) spec.paths = paths;
    const TP = trainPaths(paths); if (TP.length) spec.train_paths = TP; // voies de train, séparées des chemins piétons (file : queue_paths ; le reste de paths : allées, sortie) // garage et aiguillage (avant la zone : ils y entrent)
    const all = []; for (const m of track.concat(...Object.values(paths).map(v => [].concat(v).map(String))).concat(spec.polys ? [String(spec.polys.station)] : [])) for (const i of nd(m)) all.push(pxz(i));
    const M = 80, xs = all.map(q => q[0]), zs = all.map(q => q[1]);
    spec.bbox = [Math.floor(Math.min(...xs) - M), Math.ceil(Math.max(...xs) + M), Math.floor(Math.min(...zs) - M), Math.ceil(Math.max(...zs) + M)];
    // profil : lu sur « ele » des nœuds de voie quand il existe (profileFromEle), sinon plat « à confirmer »
    const chainN = []; for (const m of track) { let n = nd(m); if (chainN.length && n[0] !== chainN[chainN.length - 1]) n = n.slice().reverse(); chainN.push(...(chainN.length ? n.slice(1) : n)); }
    const PE = profileFromEle(chainN, nd(start), NTAG, pxz, track, WAY);
    spec.level = 0; spec.flat = [0, 0]; spec.profile = [[0, 0]];
    if (PE && PE.profile) { spec.profile = PE.profile; spec.level = PE.level; spec.flat = PE.flat; }
    if (PE) { notes.push(...PE.notes); todo.push(...PE.todo); }
    if (!PE || !PE.profile) todo.push('profil en hauteur : plat (niveau 0) tant que les nœuds de voie n\'ont pas « ele » ; à régler (profile, level, flat)');
    todo.push('à confirmer dans l\'éditeur si besoin : repères forcés (tags, roles), zones keep, figures (inversions), physique (phys), clés écartées (skip)');
    notes.unshift('relation r' + site.id + ' « ' + (site.t.name || '?') + ' » : circuit de ' + track.length + ' tronçon(s) depuis la gare w' + start);
    return { spec, site: { id: site.id, name: site.t.name || null }, notes, todo, warnings, questions: questions.concat(Y.questions), yard: Y.yard };
  }
  // Relations type=site d'un extrait (liste proposée dans l'éditeur) : id, nom, et si un tronçon roller_coaster=track membre est dans l'extrait
  function siteRelations(input) {
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements([input]), { WAY, RELS } = index(els);
    return RELS.filter(r => r.t.type === 'site').map(r => ({ id: r.id, name: r.t.name || null, coaster: r.mem.some(m => m.type === 'way' && WAY.has(m.ref) && WAY.get(m.ref).t.roller_coaster === 'track') }));
  }
  const TRAIN_KEY = /^(garage|switch|moving|circuit|gar[AB]|gar\d+|gS)$/, trainPaths = P => Object.keys(P).filter(k => TRAIN_KEY.test(k));
  function withAnswers(spec, ans) { // réponses confirmées par l'utilisateur (fiche partielle) : ses clés l'emportent, polys, paths, tags et phys se complètent clé par clé
    const o = Object.assign({}, spec, ans || {});
    if (o.train_paths) delete o.train_paths; // recalculé ci-dessous
    for (const k of ['polys', 'paths', 'tags', 'phys']) if (spec[k] && ans && ans[k]) o[k] = Object.assign({}, spec[k], ans[k]);
    if (o.paths) for (const k of Object.keys(o.paths)) if (o.paths[k] === null) delete o.paths[k]; // réponse nulle = chemin retiré (choix d'une question de deduceQueues)
    if (o.paths) { const TP = trainPaths(o.paths); if (TP.length) o.train_paths = TP; }
    return o;
  }
  // ── Garage et aiguillage déduits des tronçons de la relation type=site (osmrides#54, #65 ; docs/ref/import-osm.md, « Garage et aiguillage ») ──
  // Clés de la fiche (noms des fiches écrites à la main, lus par les SITE des jeux) : garage (une voie) ou gar1…n (de la plus proche de l'appareil à la plus éloignée),
  // switch (tronçon mobile en S d'un aiguillage coulissant), garA / garB (rail mobile du circuit / rail du chariot d'un pont transbordeur à deux rails),
  // gS (tronçon en S entre un nœud du circuit à trois branches et la voie de garage). Rend { yard, questions } : appareil reconnu (indication pour SITE.yard) et questions à choix.
  // Voies de train (garage, rails mobiles, aiguillage) : jamais des chemins de visiteurs (propriétaire, 04/12 ; moteur : engine/noyau/base.js CLE_VOIE_TRAIN). La fiche les liste à part dans `train_paths`.
  const VOIE_GARAGE = /^(maintenance|storage|yard|siding)$/, ZONE_TAG = /^(waiting|brake_run|block_brake|storage|transfer)$/;
  const CONTACT = 2, PARALLELE = 5; // m : bout d'un tronçon mobile « au contact » d'une voie de garage ; degrés : rail du chariot parallèle au rail mobile du circuit (ESTIMÉS)
  function deduceYard(c) {
    const { WAY, NTAG, MW, track, nd, pxz, spec, paths, notes, todo } = c, questions = [], T = w => WAY.get(w).t;
    const role = w => T(w)['roller_coaster:track'] || T(w).service || '';
    const kind = w => { const r = role(w); return r === 'moving' ? 'moving' : VOIE_GARAGE.test(r) ? 'lane' : r ? 'autre' : 'libre'; };
    const ends = w => { const n = nd(w); return [n[0], n[n.length - 1]]; }, P = w => nd(w).map(pxz), val = ws => ws.length === 1 ? Number(ws[0]) : ws.map(Number), ids = ws => ws.map(w => 'w' + w).join(' + ');
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const dseg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0; return dist(p, [a[0] + t * dx, a[1] + t * dz]); };
    const dline = (p, L) => L.reduce((m, Q) => Math.min(m, Q.length < 2 ? dist(p, Q[0]) : Q.slice(1).reduce((n, q, i) => Math.min(n, dseg(p, Q[i], q)), Infinity)), Infinity);
    const chord = w => { const p = P(w), a = p[0], b = p[p.length - 1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const angle = (u, v) => { const d = Math.abs(u - v) % Math.PI; return Math.min(d, Math.PI - d) * DEG; }; // entre deux directions, sans le sens
    const inTrack = new Set(track), cn = new Set(track.flatMap(nd));
    const off = [...new Set(MW)].filter(w => !inTrack.has(w) && nd(w).length > 1 && (T(w).roller_coaster === 'track' || /^(rail|narrow_gauge|miniature|light_rail|funicular)$/.test(T(w).railway || '')));
    const mvC = track.filter(w => role(w) === 'moving'), mvO = off.filter(w => kind(w) === 'moving');
    // branches : tronçons hors circuit dont un bout est un nœud du circuit (nœud à trois branches) ; sans rôle = tronçon en S (gS)
    const br = off.filter(w => (kind(w) === 'libre' || kind(w) === 'lane') && ends(w).some(n => cn.has(n))), gS = br.filter(w => kind(w) === 'libre');
    // voies de garage : tronçons maintenance (storage, yard, siding) reliés bout à bout, prolongés par les tronçons sans rôle qui les touchent
    const pool = off.filter(w => (kind(w) === 'lane' || kind(w) === 'libre') && !gS.includes(w)), seen = new Set(), comps = [];
    for (const w0 of pool) { if (seen.has(w0) || kind(w0) !== 'lane') continue; const comp = [w0]; seen.add(w0);
      for (let i = 0; i < comp.length; i++) for (const w of pool) if (!seen.has(w) && ends(w).some(n => ends(comp[i]).includes(n))) { seen.add(w); comp.push(w); }
      comps.push(comp); }
    const A = mvC.concat(mvO, br).map(P); if (!A.length) A.push(...track.map(P)); // appareil (rails mobiles, branches), sinon circuit
    const deg = (comp, n) => comp.filter(w => ends(w).includes(n)).length;
    const chain = comp => { // tronçons dans l'ordre, depuis le bout le plus proche de l'appareil
      const fr = comp.flatMap(w => ends(w).filter(n => deg(comp, n) === 1).map(n => [w, n]));
      if (fr.length !== 2) { todo.push('voie de garage ramifiée ou fermée (' + ids(comp) + ') : ordre des tronçons à vérifier'); return comp.slice(); }
      fr.sort((a, b) => dline(pxz(a[1]), A) - dline(pxz(b[1]), A));
      const out = [], used = new Set(); let [w, n] = fr[0];
      while (w) { out.push(w); used.add(w); const e = ends(w), nx = e[0] === n ? e[1] : e[0]; n = nx; w = comp.find(x => !used.has(x) && ends(x).includes(nx)); }
      return out; };
    const lanes = comps.map(chain).map(l => ({ l, d: (dline(pxz(ends(l[0])[0]), A) + dline(pxz(ends(l[l.length - 1])[1]), A)) / 2 })).sort((a, b) => a.d - b.d).map(o => o.l);
    // tronçons mobiles hors circuit : au contact d'une voie de garage = S d'un aiguillage coulissant ; parallèle à un rail mobile du circuit = rail du chariot d'un pont
    const LE = lanes.flatMap(l => l.flatMap(ends)).map(pxz), sw = [], car = [], amb = [];
    for (const m of mvO) { const touch = ends(m).map(pxz).some(p => LE.some(q => dist(p, q) < CONTACT)), par = mvC.some(a => angle(chord(a), chord(m)) < PARALLELE); (touch && !par ? sw : par && !touch ? car : amb).push(m); }
    if (car.length > 1) amb.push(...car.splice(0));
    const key = base => { let k = base, n = 1; while (paths[k] != null) k = base + (++n); return k; }, got = [];
    if (lanes.length === 1) { const k = key('garage'); paths[k] = val(lanes[0]); got.push(k + ' ' + ids(lanes[0])); }
    else lanes.forEach((l, i) => { const k = key('gar' + (i + 1)); paths[k] = val(l); got.push(k + ' ' + ids(l)); });
    for (const m of sw) { const k = key('switch'); paths[k] = Number(m); got.push(k + ' w' + m); }
    if (car.length) { paths[key('garB')] = Number(car[0]); got.push('garB w' + car[0]); if (mvC.length) { paths[key('garA')] = val(mvC); got.push('garA ' + ids(mvC)); } }
    for (const w of gS) { const k = key('gS'); paths[k] = Number(w); got.push(k + ' w' + w); }
    for (const m of amb) { // même forme que deduceQueues : le choix 1 (aucun : rien d'inventé) est celui de la fiche par défaut
      const ch = [{ label: 'aucun des deux : laissé hors de la fiche', answers: {} }, { label: 'tronçon en S d\'un aiguillage coulissant (relie le circuit à une voie de garage)', answers: { paths: { switch: Number(m) } } }];
      if (mvC.length) ch.push({ label: 'rail du chariot d\'un pont transbordeur (parallèle au rail mobile du circuit ' + ids(mvC) + ')', answers: { paths: { garB: Number(m), garA: val(mvC) } } });
      questions.push({ id: 'mobile:' + m, way: m, text: 'Tronçon mobile hors circuit w' + m + ' : quel rôle ?', choices: ch, default: 0 }); }
    // appareil : zone de raccordement lue dans l'ordre du circuit (gare = 'St' ; dernière zone avant les rails mobiles = 'brake', alias de ZF, docs/manoeuvres.md)
    const zoneOf = w => role(w) === 'station' ? 'St' : ZONE_TAG.test(role(w)) ? 'B' : null, N = track.length;
    const walk = (i, dir) => { for (let k = 1; k <= N; k++) { const w = track[((i + dir * k) % N + N) % N], z = zoneOf(w); if (z) return { w, z }; } return null; };
    let yard = null, how = '';
    const atMv = () => { const f = walk(track.indexOf(mvC[0]), -1); return f ? (f.z === 'St' ? 'St' : 'brake') : null; };
    if (car.length) { yard = { device: 'traverser', at: atMv() }; how = 'pont transbordeur à deux rails'; }
    else if (sw.length) { yard = { device: 'switch', at: atMv() }; how = 'aiguillage coulissant'; }
    else if (mvC.length && lanes.length && !mvO.length && !br.length) { yard = { device: 'traverser', single: true, at: atMv() }; how = 'pont transbordeur à rail unique (rail mobile du circuit)'; }
    else if (br.length === 1 && !mvC.length && !mvO.length && lanes.length) { // nœud à trois branches (#65) : aiguillage rotatif, sans réglage dans l'éditeur
      const w = br[0], n = ends(w).find(x => cn.has(x)), seq = [];
      for (const t of track) { let q = nd(t); if (seq.length && q[0] !== seq[seq.length - 1]) q = q.slice().reverse(); seq.push(...(seq.length ? q.slice(1) : q)); }
      if (seq[seq.length - 1] === seq[0]) seq.pop(); // anneau des nœuds du circuit, dans le sens de marche
      const L = seq.length, p = seq.indexOf(n), nxt = seq[(p + 1) % L], a = pxz(seq[(p - 1 + L) % L]), b = pxz(nxt), bn = nd(w), o = pxz(bn[0] === n ? bn[1] : bn[bn.length - 2]), q0 = pxz(n);
      const back = (b[0] - a[0]) * (o[0] - q0[0]) + (b[1] - a[1]) * (o[1] - q0[1]) < 0; // branche tournée vers l'amont : le train y entre en marche arrière depuis la zone suivante
      const wi = track.findIndex(t => nd(t).includes(n) && nd(t).includes(nxt)), f = walk(wi < 0 ? 0 : wi, back ? 1 : -1) || null;
      yard = { device: 'switch', rotary: true, s: gS.length > 0, back, at: f && f.z === 'St' ? 'St' : null };
      if (!f) todo.push('aiguillage du nœud n' + n + ' : aucune zone (gare ou zone de freinage) ' + (back ? 'après' : 'avant') + ' lui sur le circuit : SITE.yard.at à écrire à la main');
      else if (f.z !== 'St') todo.push('aiguillage du nœud n' + n + ' : zone de raccordement w' + f.w + ' (zone de freinage) : numéro B<k> à confirmer dans SITE.yard.at');
      if (!back) todo.push('aiguillage du nœud n' + n + ' pris en pointe (entrée en marche avant) : cas non rencontré, à vérifier');
      how = 'aiguillage rotatif au nœud n' + n + ((NTAG.get(n) || {}).railway === 'switch' ? ' (railway=switch)' : ' (sans railway=switch : nœud à trois branches seulement)') + (back ? ', entrée en marche arrière' : ''); }
    else if (mvC.length && !lanes.length && !mvO.length && !br.length) { // rail mobile du circuit SANS voie de garage (osmrides#74) : l'appareil est ce tronçon (repères tr0 → tr1 de l'import), positions réglées dans l'éditeur
      yard = { device: 'switch', mobile: true, lanes: [], at: 'St' }; how = 'rail mobile du circuit sans voie de garage (' + ids(mvC) + ', positions à régler dans l\'éditeur : Rails mobiles)';
      notes.push('appareil : ' + how); }
    else if (lanes.length || mvO.length || br.length) todo.push('garage : appareil non reconnu sans ambiguïté (voies ' + lanes.length + ', rails mobiles du circuit ' + mvC.length + ', hors circuit ' + mvO.length + ', branches ' + br.length + ') : SITE.yard à écrire à la main');
    if (yard && !yard.at && !yard.rotary) todo.push('garage : aucune zone (gare ou zone de freinage) avant le rail mobile du circuit : SITE.yard.at à écrire à la main');
    if (got.length) notes.push('garage : ' + got.join(', ') + (how ? ' ; appareil : ' + how + (yard.at ? ', raccordé à ' + yard.at : '') : ''));
    if (got.length || questions.length) spec.note_garage = 'Déduit d\'OSM (#54) : ' + (got.join(', ') || 'aucune voie') + (how ? ' ; ' + how : '') + (questions.length ? ' ; à confirmer : ' + questions.map(q => q.text).join(' ; ') : '') + '. Le reste de SITE.yard (côté, longueurs, vitesses) reste dans le jeu.';
    for (const q of questions) todo.push('question : ' + q.text + ' (' + q.choices.map((c, i) => (i + 1) + '. ' + c.label).join(' ; ') + ')');
    if (yard) yard.ways = Object.fromEntries(Object.entries(paths).filter(([k]) => /^(garage|switch|gar[AB]|gar\d+|gS)\d*$/.test(k)));
    return { yard, questions };
  }
  function needed(els, spec, max) { // compléments : tronçons de la fiche absents (way/<id>/full), multipolygones coupés par la zone (relation/<id>/full)
    const W = new Set(), urls = []; for (const e of els) if (e.type === 'way') W.add(String(e.id));
    const ids = (spec.track_ways || []).concat(Object.values(spec.paths || {}).flat(), Object.values(spec.polys || {}), spec.drop_ways || []).map(String);
    for (const m of [...new Set(ids)]) if (!W.has(m)) urls.push('/api/0.6/way/' + m + '/full.json');
    for (const e of els) if (e.type === 'relation' && e.tags && e.tags.type === 'multipolygon' && (e.members || []).some(m => m.type === 'way' && !W.has(String(m.ref)))) urls.push('/api/0.6/relation/' + e.id + '/full.json');
    return urls.slice(0, max || 40);
  }

  // ── Domaine skiable (docs/ref/domaine-skiable.md, étape S1) : remontées, pistes, emprise et décor d'un domaine → `const PARK={…}` du lieu (plan.data.js) + fiche d'import (domaine.fiche.json) ──
  // Entrée : extrait(s) OSM du domaine (mêmes formats que build), fiche {origine?, osm_bbox?, tolerance?, max_octets?, nom?}. Sortie : { park, fiche, texte, log }.
  // Rien n'est écarté de l'import sauf `demolished:building` (bâtiment démoli). Chaque objet OSM étiqueté tombe dans UNE catégorie et une seule (bilan de la fiche : entrées = sorties + écartés).
  // Repère : mètres depuis PARK.origin (x est, z sud, comme le plan des parcs), précision 0,1 m ; pistes et décor simplifiés (Douglas-Peucker, écart maxi `tolerance`, 2 m par défaut, relevée par paliers
  // si le plan dépasse `max_octets`, 1 Mo ESTIMÉ) ; remontées, gares et pylônes jamais simplifiés. Ce que le moteur ne sait pas (débit, durée absents d'OSM) n'est pas inventé : la fiche liste `manque`.
  const DOM_TOL = [2, 3, 5, 8, 12], DOM_MAX = 1048576, DOM_PROX_GARE = 25, DOM_PROX_PYL = 10; // paliers de simplification (m) ; taille maxi du plan (octets, ESTIMÉ) ; rattachement par proximité (m, ESTIMÉ)
  const noNum = v => { if (v == null) return null; const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*(?:m|min|p|pers)?\s*$/.exec(String(v).split(';')[0]); return m ? Number(m[1].replace(',', '.')) : null; };
  const noDuree = v => { if (v == null) return null; const m = /^\s*(\d+):(\d{1,2})\s*$/.exec(String(v)); return m ? +m[1] + (+m[2]) / 60 : noNum(v); }; // OSM : minutes (« 4 » ou « 4:30 »)
  const r1d = v => Math.round(v * 10) / 10;
  function simplifierDP(p, tol, anneau) { // p plat [x0, z0, …] ; l'écart maxi à l'original est tol ; extrémités gardées ; anneau : fermé, au moins 3 sommets distincts gardés
    const n = p.length >> 1; if (n <= 2 || !(tol > 0)) return p;
    const d2 = (i, a, b) => { const px = p[2 * i], pz = p[2 * i + 1], ax = p[2 * a], az = p[2 * a + 1], dx = p[2 * b] - ax, dz = p[2 * b + 1] - az, l = dx * dx + dz * dz; let t = l > 0 ? ((px - ax) * dx + (pz - az) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ax + t * dx - px, ez = az + t * dz - pz; return ex * ex + ez * ez; };
    const garde = new Uint8Array(n), t2 = tol * tol; garde[0] = garde[n - 1] = 1; const pile = [];
    if (anneau && n > 4) { let k = 1, dm = -1; for (let i = 1; i < n - 1; i++) { const d = (p[2 * i] - p[0]) ** 2 + (p[2 * i + 1] - p[1]) ** 2; if (d > dm) { dm = d; k = i; } } garde[k] = 1; pile.push(0, k, k, n - 1); } else pile.push(0, n - 1);
    while (pile.length) { const b = pile.pop(), a = pile.pop(); let dm = -1, im = -1; for (let i = a + 1; i < b; i++) { const d = d2(i, a, b); if (d > dm) { dm = d; im = i; } } if (dm > t2) { garde[im] = 1; pile.push(a, im, im, b); } }
    const o = []; for (let i = 0; i < n; i++) if (garde[i]) o.push(p[2 * i], p[2 * i + 1]); return o;
  }
  function domaine(input, ficheIn, opt) {
    opt = opt || {}; const fi = typeof ficheIn === 'string' ? JSON.parse(ficheIn) : (ficheIn || {});
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements(Array.isArray(input) ? input : [input]);
    const { NODE, NTAG, WAY, RELS } = index(els), log = [], ecarts = [], ecartes = [];
    let origin = fi.origine; if (!origin) { let a0 = 1e9, a1 = -1e9, o0 = 1e9, o1 = -1e9; for (const n of NODE.values()) { a0 = Math.min(a0, n.la); a1 = Math.max(a1, n.la); o0 = Math.min(o0, n.lo); o1 = Math.max(o1, n.lo); } origin = NODE.size ? [(a0 + a1) / 2, (o0 + o1) / 2].map(v => Math.round(v * 1e6) / 1e6) : [0, 0]; }
    const [lat0, lon0] = origin, kx = 111320 * Math.cos(lat0 * RAD), pt = i => { const n = NODE.get(i); return [r1d((n.lo - lon0) * kx), r1d(-(n.la - lat0) * 111320)]; };
    const flat = ids => { const o = []; for (const i of ids) { if (!NODE.has(i)) continue; const q = pt(i); if (o.length < 2 || o[o.length - 2] !== q[0] || o[o.length - 1] !== q[1]) o.push(q[0], q[1]); } return o; };
    const ferme = ids => ids.length > 3 && ids[0] === ids[ids.length - 1];
    const T = (typeof AERIAL_TYPES !== 'undefined') ? { AERIAL_TYPES, aerialType, PISTES } : (typeof require === 'function' ? require('../engine/noyau/types-osm.js') : null);
    if (!T) throw new Error('table des remontées (engine/noyau/types-osm.js) introuvable');
    const sortie = { remontees: [], pistes: [], emprise: [], pois: [], divers: [] }, couches = { forest: [], lawn: [], plaza: [], water: [], rock: [], bld: [], paths: [], roads: [], steps: [] };
    const bilan = { entrees: { ways_etiquetes: 0, ways_sans_etiquette: 0, relations: 0, noeuds_etiquetes: 0 }, sorties: { remontees: 0, pistes: 0, emprise: 0, decor: 0, divers: 0, pois: 0, gares_et_pylones: 0, dans_une_relation: 0, sans_etiquette: 0, ecartes: 0 } };
    const tg = w => w.t || {}, nomOf = t => t.name || t['name:fr'] || null;
    // ── couche de décor d'un objet (premier critère rencontré) ──
    const couche = (t, f) => { // f : fermé (surface possible) ; renvoie la clé de couches ou null
      const hw = t.highway; if (hw) { if (hw === 'steps') return 'steps'; if ((f && (t.area === 'yes' || hw === 'pedestrian')) || t['area:highway']) return 'plaza'; return ['footway', 'path', 'pedestrian', 'cycleway', 'track', 'bridleway', 'corridor', 'via_ferrata'].includes(hw) ? 'paths' : 'roads'; }
      if (t['area:highway']) return 'plaza';
      if (t.building || t['building:part']) return 'bld';
      if (t.natural === 'water' || t.water || ['reservoir', 'basin', 'riverbank'].includes(t.landuse) || t.waterway === 'riverbank' || t.waterway === 'dock' || (t.waterway && f)) return 'water';
      if (t.landuse === 'forest' || t.natural === 'wood') return 'forest';
      if (['scrub', 'heath', 'grassland', 'fell', 'wetland'].includes(t.natural) || ['grass', 'meadow', 'village_green', 'recreation_ground', 'orchard', 'farmland'].includes(t.landuse)) return 'lawn';
      if (['bare_rock', 'scree', 'rock', 'stone', 'cliff', 'shingle'].includes(t.natural)) return 'rock';
      return null;
    };
    const marque = t => { const K = ['piste:type', 'aerialway', 'landuse', 'natural', 'waterway', 'amenity', 'leisure', 'tourism', 'man_made', 'railway', 'barrier', 'power', 'boundary', 'route', 'place', 'sport']; const k = K.find(x => t[x] != null) || Object.keys(t).sort()[0]; return k + '=' + t[k]; };
    // anneaux d'un multipolygone : chemins bout à bout (hors extrait : avertissement)
    const anneaux = (ws, rid) => { const segs = ws.filter(m => WAY.has(m)).map(m => nds(m).slice()), done = []; const manque = ws.filter(m => !WAY.has(m));
      if (manque.length) ecarts.push('relation ' + rid + ' : tronçon(s) absent(s) de l\'extrait : ' + manque.map(m => 'w' + m).join(', '));
      while (segs.length) { let c = segs.shift(); for (let again = true; again && c[0] !== c[c.length - 1];) { again = false; for (let k = 0; k < segs.length; k++) { const s = segs[k]; if (s[0] === c[c.length - 1]) c = c.concat(s.slice(1)); else if (s[s.length - 1] === c[c.length - 1]) c = c.concat(s.slice(0, -1).reverse()); else if (s[s.length - 1] === c[0]) c = s.concat(c.slice(1)); else if (s[0] === c[0]) c = s.slice(1).reverse().concat(c); else continue; segs.splice(k, 1); again = true; break; } }
        done.push(c); } return done; };
    const nds = m => (WAY.get(m).nd || []).filter(i => NODE.has(i));
    const consomme = new Set(), relOf = new Map();
    for (const r of RELS) for (const mb of r.mem) if (mb.type === 'way') { if (!relOf.has(mb.ref)) relOf.set(mb.ref, []); relOf.get(mb.ref).push(r); }
    const vide = t => !Object.keys(t).length;
    // ── relations ──
    for (const r of RELS) {
      bilan.entrees.relations++; const t = r.t, id = 'r' + r.id, ws = r.mem.filter(m => m.type === 'way').map(m => m.ref), nm = nomOf(t);
      if (t['demolished:building'] != null && !t.building) { ecartes.push({ id, motif: 'demolished:building' }); bilan.sorties.ecartes++; continue; }
      const sansTag = ws.filter(m => WAY.has(m) && vide(tg(WAY.get(m)))), own = m => WAY.has(m) && !vide(tg(WAY.get(m)));
      if (t['piste:type']) { // relation de piste : tronçons sans étiquette = sa géométrie ; tronçons étiquetés = leurs propres objets (référencés)
        const g = sansTag.map(m => flat(nds(m))).filter(a => a.length >= 4); for (const m of sansTag) consomme.add(m);
        const ref = ws.filter(own).map(m => 'w' + m); sortie.pistes.push(pisteDe(id, t, g, false, ref)); bilan.sorties.pistes++; continue; }
      if (t.landuse === 'winter_sports' || t.site === 'piste') { // emprise : anneaux d'un multipolygone, sinon boîte de tous les tronçons membres
        let L = []; if (t.landuse === 'winter_sports' && t.type === 'multipolygon') { L = anneaux(ws.filter(m => (r.mem.find(x => x.ref === m).role || 'outer') !== 'inner'), id).map(c => flat(c)).filter(a => a.length >= 6); for (const m of sansTag) consomme.add(m); }
        const pts = []; for (const m of ws) if (WAY.has(m)) for (const i of nds(m)) pts.push(pt(i)); for (const mb of r.mem) if (mb.type === 'node' && NODE.has(mb.ref)) pts.push(pt(mb.ref));
        if (!pts.length && !L.length) ecarts.push('emprise ' + id + ' : aucune géométrie dans l\'extrait');
        sortie.emprise.push({ id, nom: nm, site: t.site || null, bbox: boite(pts.concat(L.flatMap(a => a.map((v, k) => k % 2 ? null : [a[k], a[k + 1]]).filter(Boolean)))), l: L, o: reste(t, ['name', 'landuse', 'site', 'type']) }); bilan.sorties.emprise++; continue; }
      const cl = couche(t, true);
      if (t.type === 'multipolygon' && cl) { const L = anneaux(ws.filter(m => m), id).map(c => flat(c)).filter(a => a.length >= 6); for (const m of sansTag) consomme.add(m); if (L.length) { couches[cl].push({ id, t: marque(t), r: L }); bilan.sorties.decor++; } else { sortie.divers.push({ id, t: marque(t), nom: nm }); bilan.sorties.divers++; } continue; }
      for (const m of sansTag) consomme.add(m); sortie.divers.push({ id, t: marque(t), nom: nm, l: sansTag.map(m => flat(nds(m))).filter(a => a.length >= 4) }); bilan.sorties.divers++;
    }
    function boite(P) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of P) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return P.length ? [a, b, c, d] : null; }
    function reste(t, pris) { const o = {}; for (const k of Object.keys(t).sort()) if (!pris.includes(k)) o[k] = t[k]; return Object.keys(o).length ? o : undefined; }
    function pisteDe(id, t, L, poly, ref) {
      const d0 = t['piste:difficulty'], d = d0 == null ? null : (d0 === 'extreme' ? 'expert' : d0);
      if (d == null) ecarts.push('piste ' + id + (nomOf(t) ? ' (' + nomOf(t) + ')' : '') + ' : piste:difficulty absente (dessinée en gris neutre, jamais devinée)');
      else if (!T.PISTES[d]) ecarts.push('piste ' + id + ' : piste:difficulty=' + d0 + ' inconnue (gris neutre)');
      return { id, nom: nomOf(t), type: t['piste:type'], diff: d0 == null ? null : d0, grooming: t['piste:grooming'] || null, poly: poly ? 1 : 0, l: L, ref: ref && ref.length ? ref : undefined, o: reste(t, ['name', 'piste:type', 'piste:difficulty', 'piste:grooming']) };
    }
    // ── chemins ──
    const idsRem = new Map(); // nœud → remontée (premier chemin qui le contient)
    for (const [wid, w] of [...WAY].sort((a, b) => a[0] - b[0])) {
      const t = tg(w), id = 'w' + wid;
      if (vide(t)) { bilan.entrees.ways_sans_etiquette++; if (consomme.has(wid)) bilan.sorties.dans_une_relation++; else bilan.sorties.sans_etiquette++; continue; }
      bilan.entrees.ways_etiquetes++;
      if (t['demolished:building'] != null && !t.building) { ecartes.push({ id, motif: 'demolished:building' }); bilan.sorties.ecartes++; continue; }
      const ids = nds(wid), pl = flat(ids), clos = ferme(ids);
      if (t.aerialway && t.aerialway !== 'station' && t.aerialway !== 'pylon' && !clos) { const R = remonteeDe(id, t, wid, ids, pl); sortie.remontees.push(R); bilan.sorties.remontees++; for (const i of ids) if (!idsRem.has(i)) idsRem.set(i, R); continue; }
      if (t['piste:type']) { sortie.pistes.push(pisteDe(id, t, [pl], clos && t.area === 'yes', null)); bilan.sorties.pistes++; continue; }
      if (t.landuse === 'winter_sports') { sortie.emprise.push({ id, nom: nomOf(t), site: null, bbox: boite(ids.map(pt)), l: [pl], o: reste(t, ['name', 'landuse']) }); bilan.sorties.emprise++; continue; }
      const cl = couche(t, clos);
      if (cl) { if (cl === 'water' && !clos) couches.water.push({ id, t: marque(t), r: [], c: pl }); else couches[cl].push({ id, t: marque(t), r: [pl] }); bilan.sorties.decor++; continue; }
      sortie.divers.push({ id, t: marque(t), nom: nomOf(t), l: [pl] }); bilan.sorties.divers++;
    }
    function remonteeDe(id, t, wid, ids, pl) {
      const ty = T.aerialType(t.aerialway), cap = noNum(t['aerialway:capacity']), occ = noNum(t['aerialway:occupancy']), dur = noDuree(t['aerialway:duration']), det = t['aerialway:detachable'];
      const bad = k => { if (t[k] != null) ecarts.push('remontée ' + id + ' : ' + k + '=' + t[k] + ' illisible (gardée telle quelle dans « o »)'); };
      const pris = ['aerialway', 'name', 'oneway']; if (cap != null) pris.push('aerialway:capacity'); else bad('aerialway:capacity'); if (occ != null) pris.push('aerialway:occupancy'); else bad('aerialway:occupancy'); if (dur != null) pris.push('aerialway:duration'); else bad('aerialway:duration');
      if (det === 'yes' || det === 'no') pris.push('aerialway:detachable');
      const R = { id, nom: nomOf(t), t: t.aerialway, cat: ty.cat, l: pl, cap, pl: occ, dur, deb: det === 'yes' ? 1 : det === 'no' ? 0 : null, oneway: t.oneway || null, g: [], py: [], o: reste(t, pris) };
      let L = 0; for (let k = 2; k < pl.length; k += 2) L += Math.hypot(pl[k] - pl[k - 2], pl[k + 1] - pl[k - 1]); R.long = Math.round(L);
      R.manque = [['aerialway:capacity', cap], ['aerialway:occupancy', occ], ['aerialway:duration', dur], ['aerialway:detachable', det == null ? null : 1]].filter(q => q[1] == null).map(q => q[0]);
      if (t.aerialway && !T.AERIAL_TYPES[t.aerialway]) ecarts.push('remontée ' + id + ' : aerialway=' + t.aerialway + ' sans catégorie connue (catégorie « autre », lue quand même)');
      return R;
    }
    // ── nœuds étiquetés : gares, pylônes (rattachés à une remontée), autres = points d'intérêt ──
    const distSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let u = l > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l : 0; u = u < 0 ? 0 : u > 1 ? 1 : u; return Math.hypot(a[0] + u * dx - p[0], a[1] + u * dz - p[1]); };
    const proche = (q, maxD) => { let best = null, bd = maxD; for (const R of sortie.remontees) for (let k = 2; k < R.l.length; k += 2) { const d = distSeg(q, [R.l[k - 2], R.l[k - 1]], [R.l[k], R.l[k + 1]]); if (d <= bd) { bd = d; best = R; } } return best; };
    const idxSur = (R, q) => { let bi = -1, bd = 1e9; for (let k = 0; k < R.l.length; k += 2) { const d = Math.hypot(R.l[k] - q[0], R.l[k + 1] - q[1]); if (d < bd) { bd = d; bi = k / 2; } } return bi; };
    for (const [nid, t] of [...NTAG].sort((a, b) => a[0] - b[0])) {
      if (!Object.keys(t).length) continue; bilan.entrees.noeuds_etiquetes++; const id = 'n' + nid, q = pt(nid), ele = noNum(t.ele);
      if (t['demolished:building'] != null && !t.building) { ecartes.push({ id, motif: 'demolished:building' }); bilan.sorties.ecartes++; continue; }
      if (t.aerialway === 'station' || t.aerialway === 'pylon') {
        let R = idsRem.get(nid) || null, prox = false; if (!R) { R = proche(q, t.aerialway === 'station' ? DOM_PROX_GARE : DOM_PROX_PYL); prox = !!R; }
        if (!R) { sortie.pois.push([q[0], q[1], 'aerialway=' + t.aerialway, nomOf(t), ele, id]); bilan.sorties.pois++; ecarts.push((t.aerialway === 'station' ? 'gare ' : 'pylône ') + id + ' : aucune remontée à moins de ' + (t.aerialway === 'station' ? DOM_PROX_GARE : DOM_PROX_PYL) + ' m (gardé comme point)'); continue; }
        if (t.aerialway === 'station') R.g.push({ id, x: q[0], z: q[1], nom: nomOf(t), acc: t['aerialway:access'] || null, ele, i: idxSur(R, q), prox: prox ? 1 : undefined, o: reste(t, ['aerialway', 'name', 'aerialway:access', 'ele']) });
        else { const e = reste(t, ['aerialway', 'ele']); R.py.push(e || prox ? [q[0], q[1], ele, e || null, prox ? 1 : 0] : [q[0], q[1], ele]); }
        bilan.sorties.gares_et_pylones++; continue; }
      const mk = marque(t), ex = reste(t, [mk.split('=')[0], 'name', 'ele']); sortie.pois.push(ex ? [q[0], q[1], mk, nomOf(t), ele, id, ex] : [q[0], q[1], mk, nomOf(t), ele, id]); bilan.sorties.pois++;
    }
    // ── sens, écarts de chaque remontée ──
    for (const R of sortie.remontees) {
      R.g.sort((a, b) => a.i - b.i);
      const entree = R.g.filter(s => s.acc === 'entry' || s.acc === 'both');
      let sens = 0, src = null;
      if (R.oneway === 'yes') { sens = 1; src = 'oneway'; } else if (R.oneway === '-1') { sens = -1; src = 'oneway'; }
      if (R.oneway === 'no') ecarts.push('remontée ' + R.id + (R.nom ? ' (' + R.nom + ')' : '') + ' : oneway=no, sens de marche non donné par OSM');
      if (!sens) { const e = R.g.filter(s => s.acc === 'entry'); if (e.length === 1 && R.g.length >= 2) { const first = R.g[0] === e[0]; sens = first ? 1 : (R.g[R.g.length - 1] === e[0] ? -1 : 0); src = sens ? 'gare' : null; } else if (e.length > 1) ecarts.push('remontée ' + R.id + (R.nom ? ' (' + R.nom + ')' : '') + ' : ' + e.length + ' gares aerialway:access=entry, sens non tranché'); else if (R.oneway !== 'no') ecarts.push('remontée ' + R.id + (R.nom ? ' (' + R.nom + ')' : '') + ' : ni oneway ni gare d\'entrée, sens inconnu'); }
      R.sens = sens; R.sensSource = src; R.entrees = entree.length;
      if (R.g.length < 2) ecarts.push('remontée ' + R.id + (R.nom ? ' (' + R.nom + ')' : '') + ' : ' + R.g.length + ' gare(s) lue(s) (deux attendues)');
      const e0 = R.g.length >= 2 && R.g[0].ele != null && R.g[R.g.length - 1].ele != null ? Math.abs(R.g[R.g.length - 1].ele - R.g[0].ele) : null; R.denivele = e0;
    }
    // ── plan : polylignes arrondies, simplifiées (paliers) ; taille mesurée ──
    const max = fi.max_octets || opt.max || DOM_MAX, tol0 = fi.tolerance || opt.tolerance || DOM_TOL[0], paliers = DOM_TOL.filter(v => v >= tol0); if (!paliers.length || paliers[0] !== tol0) paliers.unshift(tol0);
    const out = (tol) => {
      const sp = (a, an) => simplifierDP(a, tol, an).map(r1d), ring = r => sp(r, true), line = l => sp(l, false), cut = (n) => n.filter(a => a.length >= (4));
      const P = { origin, emprise: sortie.emprise.map(e => ({ id: e.id, nom: e.nom || undefined, site: e.site || undefined, bbox: e.bbox ? e.bbox.map(r1d) : undefined, l: e.l.map(ring), o: e.o })) };
      for (const k of ['forest', 'lawn', 'plaza', 'water', 'rock', 'bld']) P[k] = couches[k].map(f => { const a = f.r.map(ring); if (f.c) a.push({ l: line(f.c) }); return a; });
      for (const k of ['paths', 'roads', 'steps']) P[k] = couches[k].map(f => line(f.r[0]));
      P.remontees = sortie.remontees.map(R => ({ id: R.id, nom: R.nom || undefined, t: R.t, cat: R.cat, l: R.l, cap: R.cap == null ? undefined : R.cap, pl: R.pl == null ? undefined : R.pl, dur: R.dur == null ? undefined : R.dur, deb: R.deb == null ? undefined : R.deb, oneway: R.oneway || undefined, sens: R.sens, g: R.g, py: R.py, long: R.long, o: R.o }));
      P.pistes = sortie.pistes.map(s => ({ id: s.id, nom: s.nom || undefined, type: s.type, diff: s.diff || undefined, grooming: s.grooming || undefined, poly: s.poly || undefined, l: s.l.map(s.poly ? ring : line), ref: s.ref, o: s.o }));
      P.pois = sortie.pois; P.divers = sortie.divers.map(d => ({ id: d.id, t: d.t, nom: d.nom || undefined, l: d.l ? d.l.map(line) : undefined }));
      return P;
    };
    const HEAD = '/* Données © contributeurs OpenStreetMap (ODbL) — domaine skiable : remontées, pistes, emprise et décor. Repère en mètres depuis PARK.origin (x est, z sud), précision 0,1 m. Généré par tools/import-osm.js --domaine, ne pas éditer à la main. */\n';
    let tol = paliers[0], P = out(tol), texte = HEAD + 'const PARK=' + JSON.stringify(P) + ';\n';
    for (let k = 1; Buffer_len(texte) > max && k < paliers.length; k++) { tol = paliers[k]; P = out(tol); texte = HEAD + 'const PARK=' + JSON.stringify(P) + ';\n'; log.push('plan trop gros : tolérance relevée à ' + tol + ' m'); }
    const taille = Buffer_len(texte); if (taille > max) ecarts.push('plan de ' + taille + ' octets, au-dessus de ' + max + ' (tolérance maximale ' + tol + ' m atteinte)');
    const g = bilan.sorties; bilan.total_sorties = g.remontees + g.pistes + g.emprise + g.decor + g.divers + g.pois + g.gares_et_pylones + g.dans_une_relation + g.sans_etiquette + g.ecartes;
    bilan.total_entrees = bilan.entrees.ways_etiquetes + bilan.entrees.ways_sans_etiquette + bilan.entrees.relations + bilan.entrees.noeuds_etiquetes;
    const parDiff = {}; for (const s of sortie.pistes) { const k = s.diff || 'non donnée'; parDiff[k] = (parDiff[k] || 0) + 1; }
    const centre = R => { const k = (R.l.length >> 2) * 2; return [Math.round((lat0 - R.l[k + 1] / 111320) * 1e6) / 1e6, Math.round((lon0 + R.l[k] / kx) * 1e6) / 1e6]; };
    const fiche = { version: 1, type_de_lieu: 'domaine-skiable', role: 'station', origine: origin, osm_bbox: fi.osm_bbox || undefined, nom: fi.nom || undefined, tolerance: tol, precision_m: 0.1, max_octets: max, taille_octets: taille,
      remontees: sortie.remontees.map(R => ({ id: R.id, nom: R.nom || undefined, t: R.t, cat: R.cat, long_m: R.long, debit_h: R.cap, places: R.pl, duree_min: R.dur, debrayable: R.deb, sens: R.sens ? { valeur: R.sens, source: R.sensSource } : { valeur: 0, source: null }, gares: R.g.length, pylones: R.py.length, denivele_m: R.denivele, manque: R.manque })),
      pistes: { total: sortie.pistes.length, par_difficulte: parDiff }, emprise: sortie.emprise.map(e => ({ id: e.id, nom: e.nom, site: e.site, bbox: e.bbox })),
      elements: sortie.remontees.map(R => ({ id: R.id, nom: R.nom || (T.aerialType(R.t).nom + ' ' + R.id), rel: R.id })), origines: Object.fromEntries(sortie.remontees.map(R => [R.id, centre(R)])),
      bilan, ecartes, ecarts };
    if (!sortie.emprise.length) ecarts.push('aucune emprise (landuse=winter_sports ou relation site=piste) dans l\'extrait');
    return { park: P, fiche, texte, log, decompte: { remontees: sortie.remontees.length, pistes: sortie.pistes.length, gares: sortie.remontees.reduce((a, R) => a + R.g.length, 0), pylones: sortie.remontees.reduce((a, R) => a + R.py.length, 0), emprise: sortie.emprise.length, decor: g.decor, divers: g.divers, pois: g.pois } };
  }
  const Buffer_len = s => typeof Buffer !== 'undefined' ? Buffer.byteLength(s, 'utf8') : new TextEncoder().encode(s).length;

  return { domaine, simplifierDP, build, deduceSpec, deduceQueues, profileFromEle, siteRelations, withAnswers, merge, summary, counts, text, parseData, parseRaw, dumps, plan, needed, mergeElements, xmlElements, CATS, catOfFeat, pyRound, pyRepr, pysum, Raw };
});
