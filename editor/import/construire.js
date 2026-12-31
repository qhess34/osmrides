'use strict';
/* Construction de `const OSM` depuis l’extrait et la fiche : circuit puis décor. Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). I.x : défini dans un fichier chargé après, lu à l'appel. */
(function (I) {
  const { mergeElements, parseRaw, plain, index, RAD, pyFloat, pyRound, hyp, isIntLit, fsum, TKEYS, pmod, DEG } = I; // des fichiers chargés avant
  function build(input, specIn, opt) {
    opt = opt || {};
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements([input]);
    const specRaw = typeof specIn === 'string' ? parseRaw(specIn) : null, spec = specRaw ? plain(specRaw) : specIn;
    const { NODE, NTAG, WAY, RELS } = index(els), log = [], warnings = [], skipped = { paths: {}, polys: {} };
    const p = (...a) => log.push(a.join(' ')), warn = m => { warnings.push(m); log.push('ATTENTION : ' + m); };
    const [lat0, lon0] = spec.origin, kx = 111320 * Math.cos(lat0 * RAD);
    const W = m => { const w = WAY.get(String(m)); if (!w) throw new Missing(m); return w; };
    const nds = w => w.nd.filter(r => NODE.has(r)), tags = w => w.t, ver = w => w.v;
    const lvOfWay = t => { for (const k of ['layer', 'level']) { const v = pyFloat(String(t[k] ?? '').split(';')[0]);
      if (v != null && isFinite(v) && v !== 0) return v; } return null; }; // niveau OSM d'un tronçon (layer d'abord, puis level ; non nul)
    const WSRC = m => ['w' + m, BigInt(W(m).v)], NSRC = i => ['n' + i, BigInt(NODE.get(i).v)];
    const xy = (i, r = 2) => { const n = NODE.get(i); return [pyRound((n.lo - lon0) * kx, r), pyRound(-(n.la - lat0) * 111320, r)]; };
    const dist = (a, b) => hyp(b[0] - a[0], b[1] - a[1]);
    const TUNV = ['yes', 'true', '1', 'building_passage', 'culvert'];
    const levelInt = specRaw ? isIntLit(specRaw.level) : Number.isInteger(spec.level);
    if (spec.base) warn('mode « base » de la fiche (décor seul) non pris en charge par l\'import de l\'éditeur : le circuit n\'est pas relu');
    const track = (spec.track_ways || []).map(String);
    // ── circuit ──
    let C = null;
    const K = { track, WAY, NODE, NTAG, nds, W, tags, xy, dist, spec, specRaw, TUNV, levelInt, lvOfWay, p,
      warn }; // ce que la lecture du circuit (engine/<couche>/import*.js) reprend d'ici
    // fiche d'une attraction ajoutée depuis sa relation type=site (site_rel) : si ses tronçons ne forment plus un circuit (tronçons redécoupés ou ajoutés dans OSM depuis
    // l'ajout, Vol d'Icare 07/12 : rail moving w1590758112 tracé après coup), la liste des tronçons est relue dans la relation (même règle que deduceSpec) ; B.fiche = fiche à jour
    let fiche = null;
    const lire = (I.typeDe(spec.type) || {}).circuit;
    if (!lire) warn('type d\'attraction inconnu de cet éditeur : ' + spec.type);
    if (!spec.base && lire) try { C = lire(K); } catch (e) {
      if (!(e instanceof Missing || e instanceof Stop)) throw e;
      let D = null; if (Number.isInteger(spec.site_rel)) try { D = I.deduceSpec(els, { rel: spec.site_rel, origin: spec.origin }).spec; } catch (e2) { }
      const old = track.slice(), sw = spec.start_way, sr = spec.start_reversed;
      if (D && D.track_ways.join() !== old.join()) { track.splice(0, track.length, ...D.track_ways.map(String)); spec.start_way = D.start_way;
        if (sw !== D.start_way) delete spec.start_reversed;
        try { C = lire(K); fiche = Object.assign(plain(specRaw || spec), { track_ways: D.track_ways, start_way: D.start_way });
          if (!('start_reversed' in spec)) delete fiche.start_reversed;
          warn('tronçons du circuit changés dans OSM depuis l\'ajout de l\'attraction : liste relue dans la relation r' + spec.site_rel + ' (fiche d\'import mise à jour)'); }
        catch (e3) { if (!(e3 instanceof Missing || e3 instanceof Stop)) throw e3; track.splice(0, track.length, ...old); spec.start_way = sw;
          if (sr !== undefined) spec.start_reversed = sr; } }
      if (!C) warn('circuit non importé : ' + e.message + ' ; le circuit du fichier actuel est gardé'); }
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
          if ((out.length === nds(W(v[0])).length && n[0] === out[0]) || n[n.length - 1] === out[0]) { out = out.slice().reverse();
            n = n[0] === out[out.length - 1] ? n : n.slice().reverse(); }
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
      const trk = new Set(track), others_c = [...comps.values()].filter(ms => cyc(ms) &&
        !ms.some(m => trk.has(m))).map(ms => ms.flatMap(m => RCW.get(m).map(x_ => xy(x_))));
      const dmin = (P, Q) => { const Q2 = Q.filter((q, k) => k % 2 === 0), QQ = Q2.length ? Q2 : Q; let b = Infinity;
        for (const a of P) for (const q of QQ) { const d = Math.hypot(q[0] - a[0], q[1] - a[1]); /* seulement comparée à des seuils */ if (d < b) b = d; } return b; };
      const VT = ['track', 'station', 'lift_hill', 'brake_run', 'block_brake', 'waiting', 'moving', 'storage', 'transfer', 'maintenance', 'launch', 'launch_straight', 'launch_track', 'loop', 'switch'];
      const voieConnue = m => { const v = tags(WAY.get(m))['roller_coaster:track'] ?? 'track'; return v !== 'track' && VT.includes(v); }; // rôle connu autre que simple voie : pas une voie décorative
      for (const ms of comps.values()) {
        if (cyc(ms) || ms.some(m => drop.has(m) || SPATHS.has(m)) || ms.some(m => voieConnue(m))) continue;
        const P = ms.flatMap(m => RCW.get(m).map(x_ => xy(x_))), d_ = dmin(P, C.raw);
        if (d_ < DECO_D && others_c.every(Q => d_ < dmin(P, Q))) for (const m of ms.slice().sort()) {
          deco.push({ p: RCW.get(m).map(x_ => xy(x_, 1)), id: 'w' + m, v: BigInt(ver(WAY.get(m))) }); DECO.add(m); }
      }
      const faux = [...DECO].filter(m => tags(WAY.get(m))['roller_coaster:track'] && !VT.includes(tags(WAY.get(m))['roller_coaster:track'])); // valeur inconnue (faute de frappe) : voie quand même visible, à corriger dans OSM
      if (faux.length) warn('roller_coaster:track inconnu, à corriger dans OSM : ' + faux.map(m => 'w' + m + ' (« ' + tags(WAY.get(m))['roller_coaster:track'] + ' »)').join(', ') + ' ; dessiné comme voie décorative');
      if (deco.length) p('voies décoratives (hors circuit, immobiles) :', [...DECO].sort().join(', '));
    }
    for (const m of DECO) drop.add(m);
    const KEYS = ['building', 'building:part', 'playground', 'highway', 'natural', 'landuse', 'leisure', 'water', 'waterway', 'barrier', 'amenity', 'tourism',
      'man_made', 'railway', 'attraction', 'power', 'bridge:support', 'place', 'boundary', 'wall', 'level'];
    const feats = [], others = [], others_src = [], others_lv = [];
    const PETIT = 8; // emprise (m) sous laquelle un polygone / une ligne est importé à 0,01 m au lieu de 0,1 m (colonnes, poteaux, piliers, petits bâtiments) : seuil ESTIMÉ, un cercle de 1 m arrondi à 0,1 m devient bosselé (±10 %)
    const xyF = ids => { const q = ids.map(i => xy(i, 2)); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const a of q) { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]); }
      return Math.max(x1 - x0, z1 - z0) < PETIT ? q : ids.map(i => xy(i, 1)); };
    const area = P => fsum(P.map((q, i) => q[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * q[1])) / 2;
    const inside = (pt, P) => { let c = false, j = P.length - 1;
      for (let i = 0; i < P.length; i++) { if ((P[i][1] > pt[1]) !== (P[j][1] > pt[1]) &&
      pt[0] < (P[j][0] - P[i][0]) * (pt[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; j = i; } return c; };
    const PED_AREA = ['footway', 'pedestrian', 'path', 'steps', 'living_street', 'cycleway']; // area:highway piéton ; service et autres : pas de zone piétonne
    const isped = t => (t.highway === 'pedestrian' && (t.area === 'yes' || t.type === 'multipolygon')) || PED_AREA.includes(t['area:highway']) || t.place === 'square';
    const lay = t => { const v = pyFloat(t.layer ?? '0'); return v == null ? 0 : v; };
    const lvl = t => { let v = 0; for (const k of ['layer',
      'level']) for (const x of String(t[k] ?? '').replace(/,/g, ';').split(';')) { const f = pyFloat(x); if (f != null && f < v) v = f; } return v; };
    const numTag = (s, m) => pyFloat(String(s ?? '').replace(/,/g, '.').replace(/m/g, '').trim());
    const bheight = t => { for (const [k, m] of [['height', 1], ['building:levels', 3]]) { const f = numTag(t[k]); if (f == null) continue; const v = f * m;
      if (0 < v && v < 200) return pyRound(v, 2); } return null; };
    const wnum = (t, k) => { const v = numTag(t[k || 'width']); return v != null && 0.3 < v && v < 20 ? v : null; }, westim = t => wnum(t, 'est_width');
    const iscov = t => TUNV.includes(t.tunnel) || t.covered === 'yes' || ['yes', 'corridor'].includes(t.indoor) || lay(t) < 0;
    // fontaine : amenity=fountain, ou plan d'eau water=fountain ; un bâtiment reste un bâtiment. Tags utiles : TKEYS + fountain (type), diameter
    const estFontaine = t => !t.building && (t.amenity === 'fountain' || t.natural === 'water' && t.water === 'fountain');
    const tagsFontaine = t => { const g = {}; for (const k of TKEYS.concat('fountain', 'diameter')) if (k in t) g[k] = t[k]; return g; };
    function add(t, pp, closed, holes, src) {
      if ('demolished:building' in t) return; // bâtiment démoli (cadastre) : seul objet écarté exprès (propriétaire 3/12)
      let kind = isped(t) ? 'highway=pedestrian' :
        !opt.sansNouveaux && closed && estFontaine(t) ? 'amenity=fountain' : // même objet quel que soit son étiquetage (engine/noyau/fontaines.js)
        'area:highway' in t ? (closed ? 'area:highway=' + t['area:highway'] : null) :
        (k => k ? k + '=' + t[k] : null)(!opt.sansNouveaux && t['roof:ridge'] === 'yes' && !t.building ? 'roof:ridge' : KEYS.find(k => k in t)); // faîtage roof:ridge=yes : versants des toits (engine/noyau/faitages.js) ; area:highway non piéton (service…) : aire au sol, non praticable (1/12 : importée, plus écartée)
      if (kind === 'natural=bare_rock') kind = 'natural=rock';
      if (!(kind && pp.some(inb))) return;
      const f = { k: kind, n: t.name ?? null, c: closed ? 1n : 0n, p: pp };
      if (src) { f.id = src[0]; f.v = src[1]; }
      const hw = kind.startsWith('highway=');
      if (hw && !closed && iscov(t)) f.cv = 1n;
      if (hw && !closed && lvl(t) < 0) f.lv = lvl(t);
      if (kind.startsWith('building') && bheight(t)) f.bh = bheight(t);
      if (hw && !closed && t.bridge != null && t.bridge !== 'no' && !iscov(t)) { f.br = BigInt(Math.max(1, Math.trunc(lay(t)))); if (wnum(t)) f.w = wnum(t); }
      if (closed && holes) { const h = holes.filter(q => q.length > 3 && inside(q[0], pp)).map(q => area(q) * area(pp) < 0 ? q : q.slice().reverse());
        if (h.length) f.h = h; }
      if (kind.startsWith('building') || kind.startsWith('area:highway=') || /^man_made=(tunnel|excavation|structure)$/.test(kind) || 'layer' in t || 'level' in t ||
        'access' in t || (!opt.sansNouveaux && (hw || kind === 'amenity=shelter' || kind.startsWith('attraction=')))) { const g = {}; for (const k of TKEYS) if (k in t) g[k] = t[k];
        if (!opt.sansNouveaux && kind.startsWith('building=') && t.amenity === 'shelter') g.amenity = 'shelter'; // abri ouvert aussi étiqueté building=* : le moteur le dessine en abri
        if (!opt.sansNouveaux && t.amenity === 'shelter' && 'shelter_type' in t) g.shelter_type = t.shelter_type; // pergola : toit de végétation (decor-batiments.js)
        if (Object.keys(g).length) f.t = g; }
      if (!opt.sansNouveaux && kind === 'amenity=fountain') { const g = tagsFontaine(t); if (Object.keys(g).length) f.t = g; }
      if (!opt.sansNouveaux && closed && kind === 'barrier=hedge' && t.area === 'yes') f.t = Object.assign(f.t || {}, { area: 'yes' }); // haie en surface : massif plein
      feats.push(f);
    }
    for (const [wid, w] of WAY) {
      const t = tags(w), n_ = nds(w); if (!Object.keys(t).length || !n_.length) continue;
      const pp = xyF(n_);
      if (t.roller_coaster) { if (!spec.base && !track.includes(wid) && !drop.has(wid) && pp.some(inb)) { others.push(pp); others_src.push(['w' + wid, BigInt(w.v)]);
        others_lv.push(lvOfWay(t)); } continue; }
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
        for (const m of outs) { const n_ = nds(WAY.get(m));
          if (n_.length && n_[0] !== n_[n_.length - 1] &&
          !n_.every(i => { const q = xy(i, 1); return used.has(q[0] + ',' + q[1]); })) add(t, n_.map(i => xy(i, 1)), false, holes, RS); }
      }
    }
    const PED = feats.filter(f => f.k === 'highway=pedestrian' && f.c);
    const in_ped = q => PED.some(f => inside(q, f.p) && !(f.h || []).some(h => inside(q, h)));
    let nin = 0;
    for (const f of feats) if (['highway=footway', 'highway=path', 'highway=steps'].includes(f.k) && !f.c && !f.cv && f.p.filter(in_ped).length >= .8 * f.p.length) {
      f.in = 1n; nin++; }
    p(`zones piétonnes : ${PED.length} ; chemins fondus dedans : ${nin} ; chemins couverts : ${feats.filter(f => f.cv).length}`);
    const NODE_WAYS_ALL = new Map(); for (const w of WAY.values()) if (tags(w).highway) for (const i of nds(w)) { if (!NODE_WAYS_ALL.has(i)) NODE_WAYS_ALL.set(i, []);
      NODE_WAYS_ALL.get(i).push(w); }
    const doors = [], barriers = [];
    for (const [i, t] of NTAG) if ('entrance' in t && inb(xy(i))) doors.push([...xy(i, 1), t.entrance, t.name ?? null, ...NSRC(i)]);
    for (const [i, t] of NTAG) {
      if (!['swing_gate', 'gate', 'lift_gate'].includes(t.barrier) || !inb(xy(i))) continue;
      let tx = 0.0, tz = 0.0, end = 0n;
      for (const w of NODE_WAYS_ALL.get(i) || []) {
        const n_ = nds(w), k = n_.indexOf(i), a = xy(n_[Math.max(0, k - 1)], 2), b = xy(n_[Math.min(n_.length - 1, k + 1)], 2), l = dist(a, b) || 1;
        if (!tx && !tz) { tx = pyRound((b[0] - a[0]) / l, 3); tz = pyRound((b[1] - a[1]) / l, 3); } if (k === 0 || k === n_.length - 1) end = 1n; }
      barriers.push([...xy(i, 1), t.ref ?? '', t['swing_gate:hinge'] ?? '', tx, tz, end, ...NSRC(i)]);
    }
    const NODE_WAYS = new Map(), nw_ = (i, w) => { if (!NODE_WAYS.has(i)) NODE_WAYS.set(i, []); NODE_WAYS.get(i).push(w); };
    for (const w of WAY.values()) if (tags(w).highway) { const n_ = nds(w); for (const i of n_.slice(0, 1).concat(n_.slice(-1))) nw_(i, w);
      for (const i of n_.slice(1, -1)) nw_(i, w); }
    const steps = [];
    for (const [wid, w] of WAY) {
      const t = tags(w), n_ = nds(w); if (t.highway !== 'steps' || n_.length < 2) continue;
      const pp = n_.map(i => xy(i, 1)); if (!pp.some(inb)) continue;
      const inc = t.incline ?? '', up = (['up', 'yes'].includes(inc) || (inc.endsWith('%') && !inc.startsWith('-'))) ? 1n :
        (inc === 'down' || inc.startsWith('-')) ? -1n : 0n;
      const ws = [n_[0], n_[n_.length - 1]].flatMap(i => (NODE_WAYS.get(i) || []).filter(o => o !== w && wnum(tags(o))).map(o => wnum(tags(o))));
      const wd = wnum(t) || (ws.length ? Math.min(...ws) : 0) || null;
      const s = { p: pp, up }; if (iscov(t)) s.cv = 1n; if (lvl(t) < 0) s.lv = lvl(t); if (wd) s.w = wd; const tt = {};
        for (const k of ['surface', 'colour', 'layer', 'level']) if (t[k]) tt[k] = t[k]; if (Object.keys(tt).length) s.t = tt; s.id = 'w' + wid; s.v = BigInt(w.v); steps.push(s);
    }
    p(`escaliers : ${steps.length} ; passerelles : ${feats.filter(f => f.br).length}`);
    const widths = [], estWidths = []; // estWidths : est_width (largeur estimée), même forme, même si width existe (l'envoi de width la retire, propriétaire 30/12) ; valeur illisible : 0
    for (const [wid, w] of WAY) { const t = tags(w), n_ = nds(w);
      if (t.highway && wnum(t) && n_.length > 1 && n_[0] !== n_[n_.length - 1]) { const pp = n_.map(i => xy(i, 1));
      if (pp.some(inb)) widths.push([wnum(t), pp, 'w' + wid, BigInt(w.v)]); }
      if (!opt.sansNouveaux && t.highway && t.est_width && n_.length > 1) { const pp = n_.map(i => xy(i, 1));
        if (pp.some(inb)) estWidths.push([westim(t) || 0, pp, 'w' + wid, BigInt(w.v)]); } }
    let impWidths = []; // largeurs par défaut sans chevauchement (largeurs.js) : tout chemin ouvert dessiné, ni sous terre, ni couvert, ni fondu dans une zone piétonne
    if (!opt.sansNouveaux) { const FILE = new Set((spec.queue_paths || []).flatMap(k => paths[k] == null ? [] : pathIds(paths[k]))), WE = new Map(steps.map(s => [s.id, s.w])), L = [];
      const niv = t => { for (const k of ['layer', 'level']) if (t[k] != null) { const v = Math.min(...String(t[k]).split(';').map(parseFloat).filter(isFinite)); if (isFinite(v)) return v; } return 0; }; // comme lvOf (moteur)
      for (const [wid, w] of WAY) { const t = tags(w), n_ = nds(w); if (!t.highway || n_.length < 2 || isped(t) || t.area === 'yes' || iscov(t) || lvl(t) < 0) continue;
        const q = n_.map(i => xy(i, 2)); if (!q.some(inb) || q.filter(in_ped).length >= .8 * q.length) continue;
        L.push({ id: 'w' + wid, hw: t.highway, p: q, nd: n_, r: niv(t), br: t.bridge != null && t.bridge !== 'no', file: FILE.has(wid), w: wnum(t) || westim(t) || 0, we: WE.get('w' + wid) }); }
      const R = I.largeursImport(L), m = v => String(pyRound(v, 1)).replace('.', ',') + ' m'; impWidths = R.impWidths;
      for (const [a, b, d] of R.reste) warn(`chemins qui se chevauchent encore (${a.w ? 'largeur OSM gardée' : 'largeur minimale atteinte'}) : ${a.id}${a.w ? ' (' + m(a.w) + ')' : ''} et ${b.id}${b.w ? ' (' + m(b.w) + ')' : ''}, axes à ${m(d)}`); }
    const res = {}; res.cps = C ? C.cpsOut : null;
    if (widths.length) res.widths = widths; if (estWidths.length) res.estWidths = estWidths; if (impWidths.length) res.impWidths = impWidths; if (steps.length) res.stairs = steps; if (doors.length) res.doors = doors; if (barriers.length) res.barriers = barriers;
    if (C && C.tunnels.length) res.tunnels = C.tunnels; if (C && C.inversions.length) res.inversions = C.inversions;
    res.feats = feats; res.others = others;
    // niveau OSM des voies voisines (layer sinon level, non nul ; null sans niveau) -> OSM.othersLv, parallèle à OSM.others (ordre vertical commun, docs/ref/decor.md) ; absent si aucune n'en a. Nouveauté du portage JS
    if (!opt.sansNouveaux && others_lv.some(v => v !== null)) res.othersLv = others_lv.map(v => v === null ? null : Number.isInteger(v) ? BigInt(v) : v);
    res.paths = {}; for (const k of Object.keys(paths)) {
      try { res.paths[k] = chain_pts(paths[k]); } catch (e) { if (!(e instanceof Missing || e instanceof Stop)) throw e; skipped.paths[k] = true;
      warn('chemin « ' + k + ' » de la fiche non importé : ' + e.message); } }
    // tags OSM des chemins d'un seul way de la fiche (absents de OSM.feats, écartés par `drop`) -> OSM.pathTags {"w123": {highway, surface, width, layer…}} : le moteur dessine et rend cliquable
    // tout chemin d'après SES tags (docs/ref/decor.md « Chemins ») ; catégorie « chemins » du réimport, sans dépendre de « tags » (OSM.attrs). Nouveauté du portage JS.
    if (!opt.sansNouveaux) { const pt = {};
      for (const k of Object.keys(paths)) if (!Array.isArray(paths[k]) && !skipped.paths[k]) { const m = String(paths[k]), w = WAY.get(m), t = w ? tags(w) : {};
      if (!t.highway) continue; const g = { highway: t.highway }; for (const q of TKEYS) if (q in t) g[q] = t[q]; pt['w' + m] = g; }
      if (Object.keys(pt).length) res.pathTags = pt; }
    // niveau OSM des voies hors circuit (garage, aiguillage, rails mobiles, maintenance : clés garage, switch, moving, garA/garB, gar1…n, gS de la fiche) -> OSM.yardLv (layer sinon level, max, entier ; absent sans niveau). Nouveauté du portage JS
    if (!opt.sansNouveaux) { let yl = null;
      for (const k of Object.keys(paths)) if (I.TRAIN_KEY.test(k)) for (const m of pathIds(paths[k])) { const w = WAY.get(m); if (!w) continue;
      const v = lvOfWay(tags(w)); if (v !== null && (yl === null || v > yl)) yl = v; } if (yl !== null) res.yardLv = BigInt(Math.trunc(yl)); }
    res.polys = {}; for (const k of Object.keys(spec.polys || {})) { const w = WAY.get(String(spec.polys[k]));
      if (w) res.polys[k] = nds(w).map(i => xy(i, 1)); else { skipped.polys[k] = true; warn('polygone « ' + k + ' » de la fiche absent d\'OSM : w' + spec.polys[k]); } }
    res.trees = [...NTAG].filter(([i, t]) => t.natural === 'tree' && inb(xy(i))).map(([i]) => xy(i, 1));
    // nœuds attraction=* (rendu par type, engine/noyau/types-osm.js) : un objet à un seul point ; nouveauté du portage JS
    if (!opt.sansNouveaux) for (const [i, t] of NTAG) if (t.attraction && inb(xy(i))) {
      const f = { k: 'attraction=' + t.attraction, n: t.name ?? null, c: 0n, p: [xy(i, 1)], id: NSRC(i)[0], v: NSRC(i)[1] }, g = {};
      for (const k of TKEYS) if (k in t) g[k] = t[k]; if (Object.keys(g).length) f.t = g; feats.push(f); }
    if (!opt.sansNouveaux) for (const [i, t] of NTAG) if (estFontaine(t) && inb(xy(i))) { // fontaine relevée par un nœud : un objet à un seul point
      const f = { k: 'amenity=fountain', n: t.name ?? null, c: 0n, p: [xy(i, 1)], id: NSRC(i)[0], v: NSRC(i)[1] }, g = tagsFontaine(t);
      if (Object.keys(g).length) f.t = g; feats.push(f); }
    res.pois = [...NTAG].filter(([i, t]) => t.name && inb(xy(i))).map(([i, t]) => [xy(i, 1), t.name, ...NSRC(i)]);
    if (deco.length) res.deco = deco;
    const SRC = {}; SRC.track = C ? C.chain_ways.map(m => WSRC(m)) : null;
    if (others_src.length) SRC.others = others_src;
    if (Object.keys(res.paths).length) { SRC.paths = {}; for (const k of Object.keys(paths)) if (!skipped.paths[k]) SRC.paths[k] = pathIds(paths[k]).map(m => WSRC(m)); }
    if (Object.keys(res.polys).length) { SRC.polys = {}; for (const k of Object.keys(spec.polys)) if (!skipped.polys[k]) SRC.polys[k] = [WSRC(spec.polys[k])]; }
    SRC.trees = [...NTAG].filter(([i, t]) => t.natural === 'tree' && inb(xy(i))).map(([i]) => NSRC(i));
    res.src = SRC;
    // salle de contrôle nommée dans OSM (OSM.ctl)
    const CTLRX = /salle\s*de\s*contr[oô]le|control\s*room/i, ctl = [];
    const mrect = P => { let best = null;
      for (let k = 0; k + 1 < P.length; k++) { const ex = P[k + 1][0] - P[k][0], ez = P[k + 1][1] - P[k][1], l = hyp(ex, ez); if (l < 1e-6) continue;
      const ux = ex / l, uz = ez / l, a_ = P.map(q => q[0] * ux + q[1] * uz), b_ = P.map(q => -q[0] * uz + q[1] * ux);
      const mxa = Math.max(...a_), mna = Math.min(...a_), mxb = Math.max(...b_), mnb = Math.min(...b_), A_ = (mxa - mna) * (mxb - mnb);
      if (best === null || A_ < best[0]) { const ca = (mxa + mna) / 2, cb = (mxb + mnb) / 2;
      best = [A_, ca * ux - cb * uz, ca * uz + cb * ux, Math.atan2(uz, ux), mxa - mna, mxb - mnb]; } } return best; };
    const cpsN = C ? C.cps : (opt.oldCps || []);
    for (const [wid, w] of WAY) {
      const t = tags(w), n_ = nds(w); if (!('building' in t) || n_.length < 4 || n_[0] !== n_[n_.length - 1] ||
        !CTLRX.test(String(t.name || '').normalize('NFC'))) continue;
      const P = n_.map(i => xy(i)); if (!P.some(inb)) continue;
      const [, cx, cz, th, a_, b_] = mrect(P);
      let tp = null; for (const c of cpsN) if (!tp || (c[0] - cx) ** 2 + (c[2] - cz) ** 2 < (tp[0] - cx) ** 2 + (tp[2] - cz) ** 2) tp = c;
      const [dx, dz] = tp ? [tp[0] - cx, tp[2] - cz] : [0.0, 1.0];
      let bc = null, bv = -Infinity; for (let k = 0; k < 4; k++) {
        const c = [th + k * Math.PI / 2, k % 2 === 0 ? a_ : b_, k % 2 === 0 ? b_ : a_], v = -Math.sin(c[0]) * dx + Math.cos(c[0]) * dz; if (v > bv) { bv = v; bc = c; } }
      ctl.push({ x: pyRound(cx, 2), z: pyRound(cz, 2), angle: pyRound(pmod(bc[0] * DEG + 180, 360) - 180, 1), w: pyRound(bc[1], 2), d: pyRound(bc[2], 2), name: t.name,
        id: 'w' + wid, v: BigInt(w.v) });
    }
    if (ctl.length) res.ctl = ctl;
    if (C) { if (C.elements.length) res.elements = C.elements; if (C.stations.length) res.stations = C.stations; if (C.ele_out.length) res.ele = C.ele_out;
      if (C.levels.length && !opt.sansNouveaux) res.levels = C.levels; if (!opt.sansNouveaux) res.trackNodes = C.track_nodes;
      // gauge (mm) d'un tronçon du circuit : écartement des rails (OSM.gauge, m) ; première valeur lisible, dans l'ordre du circuit
      const G = C.chain_ways.map(m => /^\d{3,4}$/.test(tags(WAY.get(m)).gauge || '') ? +tags(WAY.get(m)).gauge / 1000 : 0).find(v => v >= .5 && v <= 2); if (G && !opt.sansNouveaux) res.gauge = G; }
    // OSM.attrs (D12) : valeurs par défaut des réglages de l'éditeur, renvoyables vers OSM
    const NCOL = { black: '#000000', white: '#ffffff', gray: '#808080', grey: '#808080', red: '#ff0000', maroon: '#800000', brown: '#a52a2a', orange: '#ffa500',
      yellow: '#ffff00', green: '#008000', blue: '#0000ff', darkgray: '#a9a9a9', lightgray: '#d3d3d3', silver: '#c0c0c0', beige: '#f5f5dc', tan: '#d2b48c' };
    const hexcol = v => { v = String(v || '').trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v)) return v;
      if (/^#[0-9a-f]{3}$/.test(v)) return '#' + [...v.slice(1)].map(c => c + c).join(''); return NCOL[v] || null; };
    const attr_of = (role, wid, keys, force) => {
      const w = W(wid), t = tags(w), got = {}; for (const k of keys) if (k in t) got[k] = t[k];
      if (!Object.keys(got).length && !force) return null;
      const pp = nds(w).map(i => xy(i));
      const o = { role, id: 'w' + wid, v: BigInt(w.v), l: pyRound(fsum(pp.slice(0, -1).map((q, k) => hyp(pp[k + 1][0] - q[0], pp[k + 1][1] - q[1]))), 1), t: got };
      const h = {}; for (const k of Object.keys(got)) if ((k === 'colour' || k === 'roof:colour') && hexcol(got[k])) h[k] = hexcol(got[k]);
        if (Object.keys(h).length) o.h = h;
      if (role === 'queue') o.p = pp.map(q => [pyRound(q[0], 1), pyRound(q[1], 1)]);
      return o;
    };
    const attrs = [], safe = f => { try {
      return f(); } catch (e) { if (e instanceof Missing) { warn('attribut non relu : ' + e.message); return undefined; } throw e; } };
    const QPW = (spec.queue_paths || []).flatMap(k => paths[k] == null ? [] : pathIds(paths[k]));
    for (const m of QPW) safe(() => { const t = tags(W(m)); if (t.highway && t.highway !== 'steps') attrs.push(attr_of('queue', m, ['surface', 'colour'], true)); });
    const stw = (spec.polys || {}).station ? WAY.get(String(spec.polys.station)) : null, stp = stw ? nds(stw).map(i => xy(i)) : null;
    if (stp) {
      attrs.push(attr_of('roof', String(spec.polys.station), ['roof:colour'], true));
      for (const [wid, w] of WAY) { const t = tags(w), n_ = nds(w);
        if (t['area:highway'] === 'footway' && t.covered === 'yes' && n_.length > 3 && n_[0] === n_[n_.length - 1]) { const P_ = n_.map(i => xy(i));
        if (inside([fsum(P_.map(q => q[0])) / P_.length, fsum(P_.map(q => q[1])) / P_.length],
        stp)) attrs.push(attr_of('plat', wid, ['surface', 'colour']) || { role: 'plat', id: 'w' + wid, v: BigInt(w.v), t: {} }); } }
    }
    const QP = QPW.filter(m => WAY.has(m)).map(m => nds(WAY.get(m)).map(i => xy(i)));
    const dseg = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz,
      u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / l2)); return hyp(q[0] - a[0] - u * dx, q[1] - a[1] - u * dz); };
    const near_queue = q => QP.some(P_ => P_.slice(0, -1).some((a, k) => dseg(q, a, P_[k + 1]) < 2.0));
    for (const [wid, w] of WAY) { const t = tags(w), n_ = nds(w);
      if (['fence', 'handrail', 'wall'].includes(t.barrier) && n_.length && QP.length && n_.every(i => near_queue(xy(i)))) {
      const a = attr_of('rail', wid, ['barrier', 'material', 'colour']); if (a && ('material' in a.t || 'colour' in a.t || a.t.barrier === 'wall')) attrs.push(a); } }
    if (C) for (const m of C.chain_ways) attrs.push(attr_of('track', m, ['colour'], true));
    if (C && !opt.sansNouveaux && C.mv_ways.length) res.movs = C.mv_ways; // rails mobiles du circuit (OSM.movs)
    if (C && (C.rebs || []).length) res.rebs = C.rebs; // aiguillages du circuit à rebroussement (OSM.rebs)
    if (C && !opt.sansNouveaux) for (const [m, a, b] of C.tun_ways) { const o = attr_of('tunnel', m, ['material', 'tunnel:material', 'roof:colour'], true); o.s = [a, b];
      attrs.push(o); } // tunnels de voie : matière (#74)
    if (attrs.length) res.attrs = attrs;
    for (const k of spec.skip || []) delete res[k];
    if (opt.sansNouveaux) for (const f of feats) delete f.t;
    return { res, ok: { circuit: !!C }, skipped, warnings, log, fiche };
  }
  class Missing extends Error { constructor(m) { super('tronçon w' + m + ' absent de l\'extrait OSM (supprimé ou hors zone)'); } }
  class Stop extends Error { }
  Object.assign(I, { build, Stop });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
