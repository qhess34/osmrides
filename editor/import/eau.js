'use strict';
/* Lecture d'un parcours aquatique dans OSM (docs/ref/aquatique.md) : relation type=site dont les membres sont des voies water_ride=track.
   water_ride:track = station | lift_hill | wheeled | slide ; le reste est du canal. La boucle doit se refermer, dans le sens des voies.
   OSM ne donne aucune hauteur : elles sont ESTIMÉES d'après layer, incline et les montées et descentes taguées (PAR_COUCHE m par couche). */
const PAR_COUCHE = 4, ROLE = { station: 'station', lift_hill: 'lift', wheeled: 'drop', slide: 'drop' };

function lireParcours(elements, id) {
  const N = new Map(), W = new Map(), R = new Map();
  for (const e of elements) (e.type === 'node' ? N : e.type === 'way' ? W : R).set(e.id, e);
  const rel = R.get(id); if (!rel) throw new Error('relation ' + id + ' absente');
  const voies = rel.members.filter(m => m.type === 'way' && W.has(m.ref) && (W.get(m.ref).tags || {}).water_ride === 'track').map(m => W.get(m.ref));
  if (!voies.length) throw new Error('relation ' + id + ' : aucune voie water_ride=track');
  const debut = new Map(voies.map(w => [w.nodes[0], w])), depart = voies.find(w => w.tags['water_ride:track'] === 'station');
  if (!depart) throw new Error('aucune voie water_ride:track=station');
  const chaine = []; for (let w = depart; w && !chaine.includes(w); w = debut.get(w.nodes[w.nodes.length - 1])) chaine.push(w);
  if (chaine.length !== voies.length || chaine[chaine.length - 1].nodes.slice(-1)[0] !== depart.nodes[0])
    throw new Error('les voies ne forment pas une boucle dans un seul sens (' + chaine.length + ' sur ' + voies.length + ' enchaînées)');
  const o = N.get(depart.nodes[0]), k = 111320 * Math.cos(o.lat * Math.PI / 180), xz = n => [(N.get(n).lon - o.lon) * k, -(N.get(n).lat - o.lat) * 111320];
  const long = w => w.nodes.slice(1).reduce((s, n, i) => { const a = xz(w.nodes[i]), b = xz(n); return s + Math.hypot(b[0] - a[0], b[1] - a[1]); }, 0);
  const role = w => ROLE[w.tags['water_ride:track']] || 'channel', haut = w => Math.max(0, +w.tags.layer || 0) * PAR_COUCHE;
  // hauteur à la fin de chaque voie (ESTIMÉE) : une montée finit à la couche la plus haute du pont qu'elle atteint (2 m de plus si la suite descend encore),
  // une descente taguée finit au sol, un pont garde sa couche, une voie sans couche est au sol (sauf avant une descente taguée : elle garde la hauteur).
  const fin = chaine.map((w, i) => {
    let j = i; while (j + 1 < chaine.length && role(chaine[j]) === 'lift' && role(chaine[j + 1]) === 'lift') j++;
    const r = role(w), suite = chaine[(i + 1) % chaine.length];
    if (r === 'drop') return role(suite) === 'drop' ? null : 0;
    if (r === 'lift') { const c = Math.max(haut(chaine[j]), haut(chaine[(j + 1) % chaine.length])); return j === i ? c + (suite.tags.incline === 'down' ? 2 : 0) : null; }
    return haut(w);
  });
  // les null (milieu d'une montée ou d'une descente en plusieurs voies) : répartis selon la longueur
  for (let i = 0; i < fin.length; i++) if (fin[i] === null) {
    let j = i; while (fin[j] === null) j++;
    const h0 = i ? fin[i - 1] : 0, seg = chaine.slice(i, j + 1).map(long), tot = seg.reduce((a, b) => a + b, 0);
    let s = 0; for (let m = i; m < j; m++) { s += seg[m - i]; fin[m] = h0 + (fin[j] - h0) * s / tot; }
  }
  const cps = [], sections = [];
  chaine.forEach((w, i) => {
    const h0 = fin[(i + chaine.length - 1) % chaine.length], h1 = fin[i], tot = long(w), r = role(w); let fait = 0;
    const dernier = sections[sections.length - 1];
    const tag = 'w' + i;
    if (r !== 'channel' && !(dernier && dernier.t === r && dernier.fin === i)) sections.push({ t: r, s0: tag, s1: 'w' + (i + 1), fin: i + 1, voies: [w.id] });
    else if (r !== 'channel') Object.assign(dernier, { s1: 'w' + (i + 1), fin: i + 1 }).voies.push(w.id);
    w.nodes.slice(1).forEach((n, j) => {
      const a = xz(w.nodes[j]), b = xz(n), l = Math.hypot(b[0] - a[0], b[1] - a[1]), pas = Math.max(1, Math.round(l / 2.5));
      for (let m = 0; m < pas; m++) { const u = m / pas, h = h0 + (h1 - h0) * (fait + l * u) / tot;
        cps.push([+(a[0] + (b[0] - a[0]) * u).toFixed(2), +h.toFixed(2), +(a[1] + (b[1] - a[1]) * u).toFixed(2), 0].concat(!j && !m ? [tag] : [])); }
      fait += l;
    });
  });
  // bâtiments membres de la relation (voies ou multipolygones) : les seuls toits dessinés
  const bat = [];
  for (const m of rel.members) {
    const e = m.type === 'way' ? W.get(m.ref) : m.type === 'relation' ? R.get(m.ref) : null; if (!e || !(e.tags || {}).building) continue;
    for (const w of m.type === 'way' ? [e] : e.members.filter(x => x.role === 'outer').map(x => W.get(x.ref)).filter(Boolean))
      bat.push({ k: 'building=' + e.tags.building, n: null, c: 1, p: w.nodes.map(n => xz(n).map(v => +v.toFixed(2))), id: 'w' + w.id, v: 1, t: e.tags });
  }
  const fins = 'w' + chaine.length;
  for (const q of sections) { if (q.s1 === fins) q.s1 = null; delete q.fin; } // null = fin du tour
  return { cps, sections, bat, nom: rel.tags.name, origine: [o.lat, o.lon], longueur: chaine.reduce((s, w) => s + long(w), 0) };
}
module.exports = { lireParcours, PAR_COUCHE };
