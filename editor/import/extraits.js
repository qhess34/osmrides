'use strict';
/* Extraits OSM (JSON ou XML), fusion, index, catégories du réimport. Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). */
(function (I) {
  // ── Extrait OSM : JSON de l'API 0.6 (elements) ou XML .osm ; plusieurs extraits fusionnés (tuiles, objets complets), triés par id comme un extrait unique ──
  function xmlElements(x) {
    const out = [], ent = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,
      (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) :
      { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()]);
    const attrs = s => { const o = {}; s.replace(/([\w:]+)="([^"]*)"/g, (m, k, v) => { o[k] = ent(v); }); return o; };
    const re = /<(node|way|relation)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g; let m;
    while ((m = re.exec(x))) {
      const a = attrs(m[2]), e = { type: m[1], id: +a.id, version: +(a.version || 0) }, body = m[4] || '';
      if (m[1] === 'node') { e.lat = Number(a.lat); e.lon = Number(a.lon); }
      const tg = {}; let has = false; body.replace(/<tag\b([^>]*)\/>/g, (q, s) => { const t = attrs(s); tg[t.k] = t.v; has = true; }); if (has) e.tags = tg;
      if (m[1] === 'way') { e.nodes = []; body.replace(/<nd\b([^>]*)\/>/g, (q, s) => { e.nodes.push(+attrs(s).ref); }); }
      if (m[1] === 'relation') { e.members = [];
        body.replace(/<member\b([^>]*)\/>/g, (q, s) => { const t = attrs(s); e.members.push({ type: t.type, ref: +t.ref, role: t.role || '' }); }); }
      out.push(e);
    }
    return out;
  }
  const elementsOf = d => typeof d === 'string' ? (/^\s*</.test(d) ? xmlElements(d) : JSON.parse(d).elements || []) : Array.isArray(d) ? d : (d && d.elements) || [];
  function mergeElements(list) { // plusieurs extraits : un objet par (type, id), version la plus récente ; nœuds, chemins puis relations, par id croissant
    const by = new Map();
    for (const d of list) for (const e of elementsOf(d)) { if (!e || !['node', 'way', 'relation'].includes(e.type)) continue; const k = e.type[0] + e.id, o = by.get(k);
      if (!o || (e.version || 0) > (o.version || 0)) by.set(k, e); }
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
    ['eau', 'Eau (plans d\'eau, cours d\'eau, fontaines)'],
    ['structures', 'Structures (tunnels, tranchées, ouvrages, quais railway=*)'],
    ['decor', 'Sol, végétation, rochers, arbres et points nommés'],
    ['tags', 'Attributs de traçabilité OSM (OSM.attrs : rôle, version) hors objets des autres catégories']];
  const catOfFeat = k => /^(building|roof:ridge=)/.test(k) ? 'batiments' :
    /^highway=/.test(k) ? 'chemins' : /^(natural=water|waterway=|water=|amenity=fountain)/.test(k) ? 'eau' : /^(man_made=|railway=)/.test(k) ? 'structures' : 'decor';
  const KEYCAT = { cps: 'circuit', tunnels: 'circuit', inversions: 'circuit', elements: 'circuit', stations: 'circuit', ele: 'circuit', trackNodes: 'circuit', gauge: 'circuit',
    levels: 'circuit', yardLv: 'circuit', movs: 'circuit', rebs: 'circuit', others: 'circuit', othersLv: 'circuit', deco: 'circuit',
    polys: 'batiments', ctl: 'batiments', paths: 'chemins', pathTags: 'chemins', stairs: 'chemins', widths: 'chemins', estWidths: 'chemins', impWidths: 'chemins', doors: 'chemins', barriers: 'chemins',
      trees: 'decor', pois: 'decor', attrs: 'tags' };
  const SRCCAT = { track: 'circuit', others: 'circuit', paths: 'chemins', polys: 'batiments', trees: 'decor' };
  const TKEYS = ['height', 'min_height', 'building:levels', 'roof:shape', 'roof:orientation', 'roof:height', 'roof:angle', 'roof:colour', 'roof:direction',
    'roof:levels', 'roof:material', 'building:material', 'building:colour', 'colour', 'layer', 'level', 'material', 'tunnel:material', 'floor:material', 'surface',
    'access', 'width'];
  Object.assign(I, { xmlElements, mergeElements, index, CATS, catOfFeat, KEYCAT, SRCCAT, TKEYS });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
