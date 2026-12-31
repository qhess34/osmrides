// Test de l'envoi vers OSM (issue #46, D12) : node tools/osm-sync-test.js [--ui] [--shot=f.jpg]
// FAUX serveur OSM local uniquement (OAuth2 PKCE simulé, API 0.6 simulée) : aucun appel réseau réel, jamais d'écriture vers openstreetmap.org.
// Vérifie : écarts GAME <-> OSM.attrs (editor/schema.js osmDiff, dont les attrs réels des .data.js lus par vm), connexion PKCE (challenge S256 et verifier), refus sans connexion,
// refus d'une valeur hors liste blanche, refus (409) si la version a changé depuis l'import (aucun changeset ouvert), osmChange envoyé (modify : tags existants gardés, nds conservés ;
// create : ids négatifs, polygone fermé, coordonnées depuis l'origine de la spec), changeset commenté (created_by) puis fermé, jeton absent des fichiers du dépôt ;
// #74 : matière des tunnels (GAME.tunnels -> material, relation comprise), altitudes de la voie (ele des nœuds : référence, écarts, refus, aller-retour avec profileFromEle).
// --ui : l'éditeur (Playwright, NODE_PATH=$(npm root -g)) ouvre le panneau d'envoi, se connecte (fenêtre simulée), envoie ; --shot : capture du panneau (600x450, JPEG 70).
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const { spawn } = require('child_process');
const S = require('../editor/schema.js');
const LIB = path.resolve(__dirname, '..'), ROOT = path.resolve(process.env.JEU || path.join(LIB, '..', 'osmrides_parks')), EP = 18787, FP = 18790, BASE = 'http://127.0.0.1:' + EP, FAKE = 'http://127.0.0.1:' + FP;
const args = process.argv.slice(2), UI = args.includes('--ui'), SHOT = (args.find(a => a.startsWith('--shot=')) || '').slice(7);
const TOKEN = 'TOK-' + 'SECRET'; // construit pour que ce fichier ne contienne pas le jeton recherché dans le dépôt
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

// ── faux serveur OSM ──
const LOG = []; let versions = { 100: 7, 101: 3 }; const codes = new Map(); let challenge = null;
const NODES = { 501: 4, 502: 1 }, RELS = { 600: 2 }; // nœuds de voie (ele) et relation de tunnel (#74) : versions dans le faux OSM
const WAYS = { 100: '<tag k="highway" v="footway"/><tag k="surface" v="asphalt"/><tag k="name" v="A &amp; B"/>', 101: '<tag k="highway" v="footway"/>' };
const fake = http.createServer((req, res) => {
  const u = new URL(req.url, FAKE); let b = ''; req.on('data', c => b += c); req.on('end', () => {
    LOG.push({ m: req.method, p: u.pathname, auth: req.headers.authorization || '', b });
    const j = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/oauth2/authorize') {
      challenge = { c: u.searchParams.get('code_challenge'), m: u.searchParams.get('code_challenge_method'), cid: u.searchParams.get('client_id'), sc: u.searchParams.get('scope'), ru: u.searchParams.get('redirect_uri') };
      const code = 'code' + codes.size; codes.set(code, 1); res.writeHead(302, { Location: u.searchParams.get('redirect_uri') + '?code=' + code + '&state=' + u.searchParams.get('state') }); return res.end();
    }
    if (u.pathname === '/oauth2/token') {
      const f = new URLSearchParams(b), v = f.get('code_verifier') || '';
      const good = codes.has(f.get('code')) && challenge && crypto.createHash('sha256').update(v).digest('base64url') === challenge.c && f.get('client_id') === 'CID123' && f.get('redirect_uri') === challenge.ru;
      LOG[LOG.length - 1].tokenOk = !!good; return good ? j(200, { access_token: TOKEN, token_type: 'Bearer', scope: 'write_api' }) : j(400, { error: 'invalid_grant' });
    }
    if (u.pathname === '/api/0.6/user/details.json') return j(200, { user: { display_name: 'Testeur' } });
    let m;
    if ((m = /^\/api\/0\.6\/way\/(\d+)$/.exec(u.pathname)) && req.method === 'GET') {
      if (!WAYS[m[1]] && !versions[m[1]]) { res.writeHead(404); return res.end(); }
      if (!WAYS[m[1]]) WAYS[m[1]] = '<tag k="highway" v="footway"/>';
      res.writeHead(200, { 'Content-Type': 'text/xml' }); return res.end(`<?xml version="1.0"?><osm><way id="${m[1]}" version="${versions[m[1]]}" changeset="1"><nd ref="11"/><nd ref="12"/><nd ref="13"/>${WAYS[m[1]]}</way></osm>`);
    }
    if ((m = /^\/api\/0\.6\/node\/(\d+)$/.exec(u.pathname)) && req.method === 'GET') { if (!NODES[m[1]]) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/xml' }); return res.end(`<?xml version="1.0"?><osm><node id="${m[1]}" version="${NODES[m[1]]}" changeset="1" lat="49.1234567" lon="2.5432100"><tag k="railway" v="roller_coaster"/>${m[1] === '501' ? '<tag k="ele" v="112.4"/>' : ''}</node></osm>`); }
    if ((m = /^\/api\/0\.6\/relation\/(\d+)$/.exec(u.pathname)) && req.method === 'GET') { if (!RELS[m[1]]) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/xml' }); return res.end(`<?xml version="1.0"?><osm><relation id="${m[1]}" version="${RELS[m[1]]}" changeset="1"><member type="way" ref="31" role="outer"/><member type="way" ref="32" role="inner"/><tag k="type" v="multipolygon"/><tag k="man_made" v="tunnel"/><tag k="tunnel:material" v="concrete"/></relation></osm>`); }
    if (u.pathname === '/api/0.6/changeset/create') { res.writeHead(200); return res.end('4242'); }
    if (u.pathname === '/api/0.6/changeset/4242/upload') {
      res.writeHead(200, { 'Content-Type': 'text/xml' }); return res.end('<diffResult version="0.6"><way old_id="100" new_id="100" new_version="8"/><way old_id="-5" new_id="900" new_version="1"/></diffResult>');
    }
    if (u.pathname === '/api/0.6/changeset/4242/close') { res.writeHead(200); return res.end(); }
    res.writeHead(404); res.end();
  });
});

// ── serveur de l'éditeur ──
let srv = null;
async function startEditor(cfg) {
  const cf = path.join(os.tmpdir(), 'osm-sync-test-' + process.pid + '.json'); fs.writeFileSync(cf, JSON.stringify(cfg));
  srv = spawn(process.execPath, [path.join(LIB, 'editor/server.js')], { env: Object.assign({}, process.env, { PORT: String(EP), T2Z_ROOT: ROOT, OSM_CONFIG: cf }), stdio: ['ignore', 'pipe', 'inherit'] });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(BASE + '/api/sites')).ok) return cf; } catch (e) { } await sleep(50); }
  throw new Error('serveur injoignable');
}
const post = (p, o) => fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }).then(async r => ({ s: r.status, j: await r.json() }));
const get = p => fetch(BASE + p).then(r => r.json());
const nCs = () => LOG.filter(l => l.p === '/api/0.6/changeset/create').length;

(async () => {
  await new Promise(r => fake.listen(FP, '127.0.0.1', r));
  const cf = await startEditor({ clientId: 'CID123', api: FAKE, auth: FAKE });
  try {
    // 1. écarts (schema.osmDiff)
    const attrs = [{ role: 'queue', id: 'w100', v: 7, l: 30, t: { surface: 'asphalt' } }, { role: 'queue', id: 'w101', v: 3, l: 5, t: { surface: 'fine_gravel', colour: 'grey' }, h: { colour: '#808080' } },
      { role: 'rail', id: 'w102', v: 1, l: 4, t: { barrier: 'fence', material: 'metal' } }, { role: 'roof', id: 'w103', v: 2, l: 1, t: { 'roof:colour': '#a24e38' }, h: { 'roof:colour': '#a24e38' } },
      { role: 'track', id: 'w104', v: 2, l: 9, t: {} }];
    const plats = [[[0, 0], [10, 0], [10, 3], [0, 3]]];
    ok(S.osmDiff({}, attrs, { plats }).length === 0, 'aucun réglage dans GAME : aucun écart');
    let d = S.osmDiff({ look: { queue: { tex: 'sand' }, rail: 'metal', roof: '#a24e38', plat: { tex: 'deck', col: '#8a6c4c' } }, site: { track: { spine: '#336699' } } }, attrs, { plats });
    ok(d.filter(x => x.id === 'w100' && x.key === 'surface' && x.from === 'asphalt' && x.to === 'compacted').length === 1, 'asphalte -> sable : surface=compacted proposée');
    ok(!d.some(x => x.id === 'w101'), 'fine_gravel = sable : pas d\'écart');
    ok(!d.some(x => x.role === 'rail' || x.role === 'roof'), 'matériau et toit identiques : pas d\'écart');
    ok(S.osmDiff({ look: { railCol: '#4F6B4A' } }, attrs, { plats }).map(x => x.id + x.key + x.to).join() === 'w102colour#4f6b4a', 'teinte des garde-corps : colour proposée sur la barrière');
    ok(!d.some(x => x.role === 'track'), 'couleur de la voie : jamais renvoyée vers OSM');
    const cr = d.filter(x => x.type === 'create'); ok(cr.length === 1 && cr[0].tags.surface === 'wood' && cr[0].tags.colour === '#8a6c4c' && cr[0].tags['area:highway'] === 'footway' && cr[0].tags.covered === 'yes', 'création du polygone du quai proposée (surface=wood, colour)');
    d = S.osmDiff({ look: { queue: { col: '#808080' }, roof: '#112233' } }, attrs, { plats });
    ok(!d.some(x => x.id === 'w101') && d.some(x => x.role === 'roof' && x.from === '#a24e38' && x.to === '#112233'), 'grey = #808080 sans écart ; toit modifié');
    for (const id of ['zeus', 'hourra', 'oziris', 'goudurix']) { // attrs réels (lus par vm, jamais affichés)
      const ctx = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.data.js'), 'utf8') + ';this.O=OSM', ctx);
      const A = ctx.O.attrs; ok(Array.isArray(A) && A.length && A.every(a => /^w\d+$/.test(a.id) && a.v >= 1 && a.role), id + ' : OSM.attrs ' + (A ? A.length : 0) + ' objets avec id et version');
      const dd = S.osmDiff({ look: { queue: { tex: 'pavers' } } }, A, {}); ok(dd.length === A.filter(a => a.role === 'queue').length, id + ' : un écart par chemin de file pour pavés');
    }
    // 1b. matière des tunnels (#74) : GAME.tunnels <-> material / tunnel:material des objets des tunnels dessinés
    const tun = [{ id: 'w601', v: 5, t: { layer: '1' } }, { id: 'r600', v: 2, t: { 'tunnel:material': 'concrete' } }, { id: 'w602', v: 1, t: { material: 'Stone' } }];
    d = S.osmDiff({ tunnels: { w601: { material: 'brick' }, r600: { material: 'concrete' }, w602: { material: 'stone' }, w999: { material: 'wood' } } }, attrs, { tunnels: tun });
    ok(d.length === 1 && d[0].role === 'tunnel' && d[0].id === 'w601' && d[0].v === 5 && d[0].key === 'material' && d[0].from === '' && d[0].to === 'brick', 'tunnel : material=brick proposé sur le way, égal à tunnel:material ou à la valeur OSM (casse) : aucun écart, objet inconnu ignoré');
    ok(S.osmDiff({ tunnels: { r600: { material: 'glass' } } }, [], { tunnels: tun }).some(x => x.id === 'r600' && x.from === '' && x.to === 'glass'), 'tunnel : relation (multipolygone) modifiable');
    ok(S.validate({ tunnels: { w601: { material: 'brick' } } }, {}).errors.length === 0 && S.validate({ tunnels: { w601: { material: 'gold' } } }, {}).errors.length === 1 && S.validate({ tunnels: { n5: { material: 'wood' } } }, {}).errors.length === 1, 'GAME.tunnels validé (matière de la liste, id w / r)');
    // 1b bis. escaliers (propriétaire 24/12) : surface et colour renvoyés sur leur way ; réglage de toute la file : ses escaliers seulement
    { const st = [{ id: 'w701', v: 3, t: { surface: 'wood' }, q: true }, { id: 'w702', v: 1, t: {}, q: false }];
      const a = S.osmDiff({ look: { ways: { w702: { tex: 'concrete', col: '#808080' } } } }, attrs, { stairs: st }), c = S.osmDiff({ look: { queue: { tex: 'deck' } } }, [], { stairs: st }), e = S.osmDiff({ look: { queue: { tex: 'pavers' } } }, [], { stairs: st });
      ok(a.length === 2 && a.every(x => x.role === 'stair' && x.id === 'w702' && x.v === 1) && a[0].to === 'concrete' && a[1].to === '#808080', 'escalier : surface et colour proposés sur son way');
      ok(!c.length && e.length === 1 && e[0].id === 'w701' && e[0].from === 'wood' && e[0].to === 'paving_stones', 'escalier de la file : suit le réglage de la file, déjà égal à OSM : aucun écart'); }
    // 1b ter. largeurs (propriétaire 30/12) : saisie ou confirmée -> width ; estimée -> est_width, à part ; rien si OSM a déjà la valeur
    { const larg = [{ id: 'w801', v: 4, osm: 0, est: 0 }, { id: 'w802', v: 2, osm: 1.5, est: 0, esc: 1 }, { id: 'w803', v: 1, osm: 0, est: 0 }, { id: 'w804', v: 1, osm: 2, est: 0 }, { id: 'w805', v: 1, osm: 0, est: 2 }, { id: 'w806', osm: 0, est: 0 }, { id: 'w807', v: 3, osm: 1.2, est: 0 }],
        ways = { w801: { w: 2.25 }, w802: { w: 1.8 }, w803: { w: 2.8, est: true }, w804: { w: 3, est: true }, w805: { w: 3, est: true }, w806: { w: 2 }, w807: { w: 1.2 } }, e = S.osmDiff({ look: { ways } }, [], { larg });
      ok(e.map(x => [x.id, x.v, x.key, x.from, x.to, !!x.est].join(' ')).join('|') === 'w801 4 width  2.25 false|w802 2 width 1.5 1.8 false|w803 1 est_width  2.8 true' && e.every(x => x.role === 'way'), 'largeurs : width si saisie, est_width si estimée, ni doublon, ni estimation sur une valeur OSM, ni objet sans version');
      const er = S.osmDiff({ look: { ways: { w811: { w: 2 }, w812: { w: 2 }, w813: { w: 2 }, w814: { w: 2 }, w815: { w: 2, est: true } } } }, [], { larg: [[811, 0, 2.4], [812, 1.5, 0], [813, 2, 2.4], [814, 0, 2]].map(([i, osm, est]) => ({ id: 'w' + i, v: 1, osm, est, estTag: true })).concat({ id: 'w815', v: 1, osm: 0, est: 0, estTag: false }) });
      ok(er.map(x => [x.id, x.key, x.to, x.retire, x.retireVal].join(' ')).join('|') === 'w811 width 2 est_width 2.4|w812 width 2 est_width |w814 width 2 est_width 2|w815 est_width 2  ' && e.every(x => !x.retire), 'largeurs : est_width retirée avec width, annoncée dans l\'écart ; width déjà égale : aucun écart');
      const g = { look: { ways: { w1: { w: 2.804 }, w2: { w: 1, est: true, tex: 'deck' }, w3: { est: false } } } }, val = o => S.validate({ look: { ways: { w1: o } } }, {}).errors.length;
      ok(JSON.stringify(S.parse(S.text(g)).look.ways) === '{"w1":{"w":2.8},"w2":{"tex":"deck","w":1,"est":true}}', 'largeurs : écrites et relues dans game.js');
      ok(!val({ w: 2 }) && !val({ w: 2, est: true }) && val({ w: .2 }) && val({ w: 40 }) && val({ w: '2' }) && val({ est: true }) && val({ w: 2, est: 1 }), 'largeurs : bornes et marque « estimée » validées'); }
    // 1c. altitudes de la voie (#74) : référence, écarts, aller-retour avec l'import (profileFromEle)
    { const I = require('../editor/import-osm.js'), NN = 40, R0 = 50, XY = new Map(), NT = new Map(), chain = [];
      for (let k = 0; k < NN; k++) { const a = 2 * Math.PI * k / NN, id = 7000 + k; XY.set(id, [R0 * Math.cos(a), R0 * Math.sin(a)]); chain.push(id); } chain.push(chain[0]);
      const start = chain.slice(0, 6), cum = [0]; for (let k = 0; k < NN; k++) { const a = XY.get(chain[k]), b = XY.get(chain[k + 1]); cum.push(cum[k] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      const hOf = s => s < cum[5] + .1 ? 0 : Math.round(8 * Math.sin(Math.PI * (s - cum[5]) / (cum[NN] - cum[5])) * 100) / 100;
      chain.slice(0, -1).forEach((id, k) => NT.set(id, { ele: (112.4 + hOf(cum[k])).toFixed(2) }));
      const WY = new Map([['1', { t: {} }]]), prof = () => I.profileFromEle(chain, start, NT, i => XY.get(i), ['1'], WY).profile;
      const at = (P, s) => { for (let k = 0; k + 1 < P.length; k++) if (P[k][0] <= s + 1e-6 && s <= P[k + 1][0] + 1e-6) return P[k][1] + (P[k + 1][1] - P[k][1]) * (s - P[k][0]) / ((P[k + 1][0] - P[k][0]) || 1); return P[P.length - 1][1]; };
      const P0 = prof(), bump = s => s > 60 && s < 140 ? Math.round(5.3 * Math.sin(Math.PI * (s - 60) / 80) * 100) / 100 : 0;
      const nodes = chain.slice(0, -1).map((id, k) => ({ s: Math.round(cum[k] * 10) / 10, id: 'n' + id, v: 3, ele: +NT.get(id).ele, st: k < 6, h0: at(P0, Math.round(cum[k] * 10) / 10), h1: at(P0, Math.round(cum[k] * 10) / 10) + bump(cum[k]) }));
      const ref = S.eleRef(nodes), D = S.eleDiff(nodes, ref).items, nch = nodes.filter(n => Math.abs(n.h1 - n.h0) >= .05).length;
      ok(ref && ref.alt === 112.4 && ref.src === 'osm', 'ele : référence lue dans OSM (médiane des nœuds de la gare) = 112,4 m');
      ok(D.length === nch && nch > 5 && D.every(x => x.role === 'node' && x.key === 'ele' && /^n7\d{3}$/.test(x.id) && /^\d+\.\d$/.test(x.to)), 'ele : un écart par nœud dont la hauteur a changé (' + nch + '), arrondi 0,1 m, nœuds inchangés absents');
      const n1 = nodes.find(n => n.id === D[0].id); ok(D[0].from === String(n1.ele) && D[0].to === (Math.round((112.4 + n1.h1) * 10) / 10).toFixed(1), 'ele : avant = valeur OSM, après = référence + hauteur réglée (' + D[0].from + ' → ' + D[0].to + ')');
      const noRef = nodes.map(n => Object.assign({}, n, n.st ? { ele: null } : {})); ok(S.eleRef(noRef) === null && S.eleDiff(noRef, null).items.length === 0 && /aucune altitude de référence/.test(S.eleDiff(noRef, null).why), 'ele : sans référence (gare sans ele), renvoi désactivé avec la raison');
      const Ds = S.eleDiff(noRef, { alt: 120.0 - noRef[2].h0, src: 'saisie', node: noRef[2].id, nodeAlt: 120.0 }).items;
      ok(Ds[0].ref && Ds[0].id === noRef[2].id && Ds[0].from === '' && Ds[0].to === '120.0' && Ds.length === nch + 1, 'ele : référence saisie sur un nœud de la gare, renvoyée sur ce nœud (en tête), puis les nœuds changés');
      for (const x of D) NT.get(+x.id.slice(1)).ele = x.to; // « envoi » simulé puis réimport : profileFromEle relit ele
      const P1 = prof(), err = Math.max(...nodes.map(n => Math.abs(at(P1, n.s) - n.h1)));
      ok(err <= 0.1, 'ele : aller-retour, l\'import redonne le profil réglé à 0,1 m près (écart max ' + err.toFixed(3) + ' m)');
      ok(S.eleDiff(nodes.map(n => Object.assign({}, n, { ele: +NT.get(+n.id.slice(1)).ele })), ref).items.length === 0, 'ele : après l\'aller-retour, plus aucun écart'); }
    // 2. sans connexion
    let st = await get('/api/osm/status'); ok(st.configured && !st.loggedIn && st.api === FAKE, 'état : configuré, non connecté');
    const items = [{ type: 'modify', role: 'queue', id: 'w100', v: 7, key: 'surface', from: 'asphalt', to: 'wood' }, { type: 'modify', role: 'queue', id: 'w100', v: 7, key: 'colour', from: '', to: '#8a6c4c' },
      { type: 'create', role: 'plat', id: 'new1', v: 0, key: 'polygone du quai 1', from: '', to: '', tags: { 'area:highway': 'footway', covered: 'yes', level: '0', surface: 'wood' }, pts: [[0, 0], [10, 0], [10, 3], [0, 3]] }];
    let r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items }); ok(r.s === 401, 'envoi refusé sans connexion (401)');
    ok(nCs() === 0, 'aucun changeset ouvert sans connexion');
    // 3. connexion OAuth2 PKCE simulée
    let l = await fetch(BASE + '/osm/login', { redirect: 'manual' }); const loc = new URL(l.headers.get('location'));
    ok(l.status === 302 && loc.origin === FAKE && loc.pathname === '/oauth2/authorize' && loc.searchParams.get('scope') === 'write_api' && loc.searchParams.get('code_challenge_method') === 'S256' && loc.searchParams.get('redirect_uri') === BASE + '/osm/callback' && loc.searchParams.get('client_id') === 'CID123', 'redirection vers /oauth2/authorize (S256, write_api, redirect 127.0.0.1)');
    const a1 = await fetch(loc, { redirect: 'manual' }), cb = a1.headers.get('location'); ok(cb.startsWith(BASE + '/osm/callback?code='), 'le faux OSM renvoie le code vers /osm/callback');
    const bad = await fetch(BASE + '/osm/callback?code=zzz&state=inconnu'); ok(bad.status === 400, 'état OAuth inconnu refusé');
    const c1 = await fetch(cb); ok(c1.status === 200, 'callback accepté'); ok(LOG.some(x => x.p === '/oauth2/token' && x.tokenOk), 'échange du jeton : code_verifier conforme au challenge S256');
    st = await get('/api/osm/status'); ok(st.loggedIn && st.user === 'Testeur', 'connecté (nom lu)'); ok(!JSON.stringify(st).includes(TOKEN), 'le jeton n\'est jamais renvoyé à la page');
    // 4. refus : valeur hors liste blanche, version changée
    r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items: [{ type: 'modify', role: 'queue', id: 'w100', v: 7, key: 'highway', to: 'path' }] }); ok(r.s === 422 && nCs() === 0, 'clé hors liste blanche refusée (422), aucun changeset');
    r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items: [{ type: 'modify', role: 'queue', id: 'w100', v: 7, key: 'surface', to: '<x>' }] }); ok(r.s === 422, 'valeur hors liste refusée');
    r = await post('/api/osm/send/parc/asterix/zeus', { comment: '', items }); ok(r.s === 422, 'commentaire vide refusé');
    versions[100] = 8; r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items }); ok(r.s === 409 && r.j.conflicts && r.j.conflicts[0].id === 'w100' && r.j.conflicts[0].have === 7 && r.j.conflicts[0].now === 8, 'version changée depuis l\'import : refus 409 avec la liste');
    ok(nCs() === 0, 'aucun changeset ouvert après un refus de version'); versions[100] = 7;
    // 5. envoi
    r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Sol de la file de Zeus : surface et couleur', items });
    ok(r.s === 200 && r.j.ok && r.j.changeset === '4242' && r.j.url === FAKE + '/changeset/4242', 'envoi accepté, changeset 4242');
    const cs = LOG.find(x => x.p === '/api/0.6/changeset/create'), up = LOG.find(x => x.p === '/api/0.6/changeset/4242/upload'), cl = LOG.find(x => x.p === '/api/0.6/changeset/4242/close');
    ok(cs.auth === 'Bearer ' + TOKEN && cs.b.includes('k="created_by" v="OSMrides editor"') && cs.b.includes('k="comment" v="Sol de la file de Zeus : surface et couleur"'), 'changeset ouvert avec created_by et comment, jeton Bearer');
    ok(up && cl && LOG.indexOf(cl) > LOG.indexOf(up), 'changeset fermé après l\'envoi');
    const x = up.b;
    ok(/<modify><way id="100" version="7" changeset="4242"><nd ref="11"\/><nd ref="12"\/><nd ref="13"\/>/.test(x), 'osmChange : modify way 100 version 7, nds conservés');
    ok(x.includes('<tag k="surface" v="wood"/>') && x.includes('<tag k="colour" v="#8a6c4c"/>') && x.includes('<tag k="highway" v="footway"/>') && x.includes('<tag k="name" v="A &amp; B"/>') && !x.includes('v="asphalt"'), 'osmChange : tags modifiés, autres tags gardés (échappés)');
    ok(/<create><node id="-1" lat="49\.\d{7}" lon="2\.\d{7}" changeset="4242"\/>/.test(x) && /<way id="-5" changeset="4242"><nd ref="-1"\/><nd ref="-2"\/><nd ref="-3"\/><nd ref="-4"\/><nd ref="-1"\/>/.test(x), 'osmChange : create, nœuds -1…-4, polygone fermé -5');
    ok(x.includes('<tag k="area:highway" v="footway"/>') && x.includes('<tag k="covered" v="yes"/>') && x.includes('<tag k="level" v="0"/>'), 'osmChange : tags du polygone de quai');
    const spec = JSON.parse(fs.readFileSync(['lieux/parc/asterix/zeus.fiche.json', 'tools/specs/zeus.json'].map(f => path.join(ROOT, f)).find(f => fs.existsSync(f)), 'utf8')) /* fiche d'import ; ancien emplacement tant que le dépôt de jeu n'est pas migré */, n1 = /<node id="-2" lat="([\d.]+)" lon="([\d.]+)"/.exec(x);
    ok(n1 && Math.abs(+n1[2] - (spec.origin[1] + 10 / (111320 * Math.cos(spec.origin[0] * Math.PI / 180)))) < 2e-7 && Math.abs(+n1[1] - spec.origin[0]) < 2e-7, 'coordonnées du polygone calculées depuis l\'origine de la spec');
    ok(r.j.created.join() === 'w900', 'identifiant créé relu dans diffResult');
    ok(!LOG.some(l => !l.p.startsWith('/oauth2') && l.m !== 'GET' && l.auth !== 'Bearer ' + TOKEN), 'toute écriture porte le jeton');
    // 5b. envoi de tags de nœuds (ele) et d'une relation de tunnel (#74) : même flux (relecture, version, changeset)
    r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items: [{ type: 'modify', role: 'node', id: 'n501', v: 4, key: 'material', to: 'stone' }] }); ok(r.s === 422, 'nœud : clé autre que ele refusée');
    r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items: [{ type: 'modify', role: 'node', id: 'n501', v: 4, key: 'ele', to: '12.34' }] }); ok(r.s === 422, 'ele : plus d\'une décimale refusée');
    r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items: [{ type: 'modify', role: 'tunnel', id: 'r600', v: 2, key: 'material', to: 'gold' }] }); ok(r.s === 422, 'tunnel : matière hors liste refusée');
    NODES[501] = 5; r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Essai', items: [{ type: 'modify', role: 'node', id: 'n501', v: 4, key: 'ele', to: '118.0' }] }); ok(r.s === 409 && r.j.conflicts[0].id === 'n501', 'nœud modifié dans OSM depuis l\'import : refus 409'); NODES[501] = 4;
    const nc0 = nCs(); r = await post('/api/osm/send/parc/asterix/zeus', { comment: 'Altitudes de la voie et matière du tunnel', items: [{ type: 'modify', role: 'node', id: 'n501', v: 4, key: 'ele', from: '112.4', to: '118.0' }, { type: 'modify', role: 'node', id: 'n502', v: 1, key: 'ele', from: '', to: '113.5' }, { type: 'modify', role: 'tunnel', id: 'r600', v: 2, key: 'material', from: '', to: 'stone' }] });
    const up2 = LOG.filter(x => x.p === '/api/0.6/changeset/4242/upload').pop().b;
    ok(r.s === 200 && nCs() === nc0 + 1 && /<node id="501" version="4" changeset="4242" lat="49\.1234567" lon="2\.5432100"><tag k="railway" v="roller_coaster"\/><tag k="ele" v="118\.0"\/><\/node>/.test(up2) && /<node id="502" version="1"[^>]*><tag k="railway" v="roller_coaster"\/><tag k="ele" v="113\.5"\/><\/node>/.test(up2), 'osmChange : nœuds modifiés (position et autres tags gardés, ele posé ou remplacé)');
    ok(/<relation id="600" version="2" changeset="4242"><member type="way" ref="31" role="outer"\/><member type="way" ref="32" role="inner"\/><tag k="type" v="multipolygon"\/><tag k="man_made" v="tunnel"\/><tag k="tunnel:material" v="concrete"\/><tag k="material" v="stone"\/><\/relation>/.test(up2), 'osmChange : relation du tunnel modifiée (membres et tags gardés, material ajouté)');
    // 5c. largeurs : valeurs contrôlées, est_width refusée si width existe déjà, envoi
    const lw = (key, to, id) => ({ type: 'modify', role: 'way', id: id || 'w100', v: id ? 3 : 7, key, from: '', to }), env = items => post('/api/osm/send/parc/asterix/zeus', { comment: 'Largeurs', items });
    { const nc = nCs(), R = []; for (const v of ['0.2', '99', '2,5', '2.555', '2 m', 'narrow', '']) R.push((await env([lw('width', v)])).s, (await env([lw('est_width', v)])).s);
      R.push((await env([{ ...lw('width', '2'), role: 'queue' }])).s); ok(R.every(s => s === 422) && nCs() === nc, 'largeurs : valeur hors format ou hors bornes, autre rôle : refusés (422)');
      const w0 = WAYS[101]; WAYS[101] += '<tag k="width" v="2"/>'; r = await env([lw('est_width', '2.8', 'w101')]); ok(r.s === 409 && /width/.test(r.j.conflicts[0].now) && nCs() === nc, 'est_width refusée sur un objet qui a déjà width'); WAYS[101] = w0;
      WAYS[101] += '<tag k="est_width" v="2.4"/>'; r = await env([lw('width', '2', 'w101')]); ok(r.s === 409 && /est_width/.test(r.j.conflicts[0].now) && nCs() === nc, 'est_width présente mais non annoncée : refus 409, rien retiré en silence');
      const rt = (o, k, v) => ({ ...lw(k || 'width', v || '2', 'w101'), retire: 'est_width', ...o }), mal = [];
      for (const it of [[rt({ retire: 'surface' })], [rt({}, 'est_width')], [{ ...rt({}), role: 'queue', key: 'surface', to: 'asphalt' }], [rt({}), lw('est_width', '2', 'w101')]]) mal.push((await env(it)).s);
      ok(mal.every(s => s === 422) && nCs() === nc, 'retrait : seulement est_width, seulement avec width (422)'); WAYS[101] = w0;
      versions[101] = 4; r = await env([lw('width', '2', 'w101')]); ok(r.s === 409 && nCs() === nc, 'largeur : version changée, refus 409'); versions[101] = 3;
      WAYS[101] += '<tag k="est_width" v="2.4"/>';
      r = await env([rt({})]); const u4 = LOG.filter(x => x.p === '/api/0.6/changeset/4242/upload').pop().b, w4 = /<way id="101"[\s\S]*?<\/way>/.exec(u4)[0], cles = x => [...x.matchAll(/<tag k="([^"]*)"/g)].map(m => m[1]).sort().join();
      ok(r.s === 200 && w4.includes('<tag k="width" v="2"/>') && cles(w4) === cles(WAYS[101].replace('est_width', 'width')), 'width envoyée : est_width retirée dans la même modification, aucune autre clé (' + cles(w4) + ')');
      WAYS[101] = w0; versions[101] = 3;
      r = await env([lw('width', '1.5'), lw('est_width', '2.8', 'w101')]); const u3 = LOG.filter(x => x.p === '/api/0.6/changeset/4242/upload').pop().b;
      ok(r.s === 200 && /<way id="100"[^>]*>.*?<tag k="width" v="1\.5"\/><\/way>/.test(u3) && /<way id="101"[^>]*>.*?<tag k="est_width" v="2\.8"\/><\/way>/.test(u3) && u3.includes('<tag k="surface" v="asphalt"/>'), 'largeurs : width et est_width posées, autres tags gardés'); }
    // 6. interface (facultatif)
    if (UI) await ui();
    // 7. le jeton n'est écrit nulle part dans le dépôt
    const hit = require('child_process').spawnSync('grep', ['-rl', TOKEN, LIB, ROOT, '--exclude-dir=.git', '--exclude-dir=node_modules'], { encoding: 'utf8' }).stdout.trim(); ok(!hit, 'jeton absent des fichiers du dépôt' + (hit ? ' : ' + hit : ''));
  } catch (e) { fails++; console.log('ERREUR', e.stack); }
  if (srv) { const p = new Promise(r => srv.once('exit', r)); srv.kill('SIGTERM'); await p; }
  fs.rmSync(cf, { force: true }); fake.close();
  console.log(fails ? 'FAIL ' + fails : 'PASS'); process.exit(fails ? 1 : 0);
})();

async function ui() {
  const { chromium } = require('playwright'); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  // déconnexion simulée : on repart d'un serveur sans jeton (redémarrage)
  const p = new Promise(r => srv.once('exit', r)); srv.kill('SIGTERM'); await p;
  const cf2 = await startEditor({ clientId: 'CID123', api: FAKE, auth: FAKE });
  await page.goto(BASE + '/editor/?site=zeus'); await page.waitForFunction(() => window.ED && window.ED.isReady(), null, { timeout: 60000 });
  const real = await page.evaluate(() => window.ED.E('OSM.attrs')); for (const a of real.concat(await page.evaluate(() => window.ED.E('escOsm()')))) versions[a.id.slice(1)] = a.v; // le faux OSM connaît les objets importés, à leur version d'import
  const A = real.length; ok(A > 0, 'éditeur : OSM.attrs lu dans le jeu (' + A + ')');
  // réglage : couleur de file (la texture reste celle d'OSM : étiquette « OSM »), toit bleu, quai en platelage
  await page.evaluate(() => { window.ED.E("(GM.look={queue:{col:'#8a8a8a'},plat:{tex:'deck'},roof:'#336699'})"); window.ED.refresh(); });
  await page.evaluate(() => ED.objet('file')); await page.waitForTimeout(150); // réglages de la file : fenêtre de l'allée (propriétaire 08/12)
  const html = await page.evaluate(() => document.getElementById('selBox').innerHTML); await page.keyboard.press('Escape');
  ok(/t-mod">modifié/.test(html) && /t-osm">OSM/.test(html), 'panneau d\'apparence : étiquettes « modifié » et « OSM »');
  await page.click('#bOsm'); await page.waitForSelector('#modalOsm.on');
  ok((await page.textContent('#oMsg')).includes('non connecté'), 'panneau d\'envoi : non connecté');
  const [pop] = await Promise.all([page.waitForEvent('popup'), page.click('#oLogin')]); await pop.waitForEvent('close', { timeout: 10000 }).catch(() => {});
  await page.waitForFunction(() => document.getElementById('oMsg').textContent.includes('connecté :') || document.getElementById('oMsg').textContent.includes('— connecté'), null, { timeout: 10000 });
  { // largeurs : action explicite, estimations à part et décochées, confirmation -> width
    const ed = s => page.evaluate(s), pret = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => window.ED.isReady(), null, { timeout: 60000 }); await page.waitForTimeout(200); };
    await page.click('#oClose'); const L0 = await ed(`ED.E('largeursEd()')`), e0 = L0.filter(a => a.src === 'moteur'); for (const a of L0) if (a.v) versions[a.id.slice(1)] = a.v;
    ok(e0.length && !/"est"/.test(await ed('JSON.stringify(ED.draft())')), 'largeurs : ' + e0.length + ' estimées par le moteur, rien d\'écrit sans clic');
    await page.click('#bLarg'); await page.click('#bLargSt'); await pret();
    const W = (await ed('ED.draft()')).look.ways; ok(e0.every(a => W[a.id] && W[a.id].est === true && W[a.id].w > 0) && L0.filter(a => a.src === 'osm').every(a => !W[a.id] || W[a.id].w == null), 'largeurs : estimations enregistrées et marquées, valeurs OSM non recopiées');
    const id = e0.find(a => a.v).id, vise = async () => { const q = await ed(`ED.E('(QWAYS.concat(PONTS,escOsm()).find(a=>a.id==="${id}")).p[0]')`); await ed(`ED.objet({ t: 'file', w: '${id}' }, ${q[0]}, ${q[1]})`); };
    await vise(); await page.click('[data-largc]'); await pret(); ok(!(await ed('ED.draft()')).look.ways[id].est, 'largeurs : « Confirmer » retire la marque');
    await page.fill('[data-larg]', '1.7'); await page.press('[data-larg]', 'Tab'); await pret(); ok((await ed('ED.draft()')).look.ways[id].w === 1.7 && await ed(`ED.E('largeursEd().find(a=>a.id==="${id}").src')`) === 'editeur' && await ed('ED.modal()'), 'largeurs : saisie appliquée au jeu, fenêtre gardée');
    if (SHOT) await page.screenshot({ path: SHOT.replace(/(\.\w+)$/, '-largeur$1'), type: 'jpeg', quality: 70 });
    await ed(`ED.E('LARG_EST_TAG.add("${id}")')`); // comme si ce chemin portait est_width dans OSM
    await page.keyboard.press('Escape'); await page.click('#bOsm'); await page.waitForSelector('#oEst');
    ok((await page.locator('#oList label', { hasText: 'est_width retirée' }).allTextContents()).map(t => t.includes(id) && /width : \(absent\) → 1\.7/.test(t)).join() === 'true', 'envoi : la liste montre « est_width retirée » avant l\'envoi');
    const D = await ed('ED.osmItems'), nE = D.filter(x => x.est).length; ok(D.some(x => x.id === id && x.key === 'width' && x.to === '1.7') && nE === e0.filter(a => a.v).length - 1 && await page.locator('#oEst input').count() === nE && await page.locator('#oEst input:checked').count() === 0, 'envoi : largeur saisie en width, ' + nE + ' estimées en est_width, à part et décochées');
    await page.click('#oClose'); await vise(); await page.click('[data-largo]'); await pret(); ok(!((await ed('ED.draft()')).look.ways[id] || {}).w, 'largeurs : « Origine » retire la largeur');
    await page.keyboard.press('Escape'); await page.click('#bLarg'); await page.click('#bLargRe'); await pret(); ok(!/"est"/.test(await ed('JSON.stringify(ED.draft())')), 'largeurs : « Retirer » enlève toutes les estimations');
    await page.keyboard.press('Escape'); await page.click('#bOsm'); await page.waitForSelector('#modalOsm.on'); await page.waitForFunction(() => document.getElementById('oMsg').textContent.includes('— connecté')); }
  const n = await page.locator('#oList input:checked').count(), cre = await page.locator('#oList input:not(:checked)').count(); ok(n >= 4 && cre >= 1, 'liste des écarts à cocher (' + n + ' cochés), polygone(s) du quai décoché(s) par défaut (' + cre + ')');
  await page.evaluate(() => { document.getElementById('oCom').value = 'Sol de la file, du quai et toit de la gare (Zeus), depuis OSMrides'; });
  if (SHOT) { await page.setViewportSize({ width: 600, height: 450 }); await page.screenshot({ path: SHOT, type: 'jpeg', quality: 70 }); await page.setViewportSize({ width: 1280, height: 800 }); }
  const before = nCs(); await page.click('#oSend'); await page.waitForFunction(() => window.ED.osmResult, null, { timeout: 10000 });
  ok((await page.evaluate(() => window.ED.osmResult)).ok && nCs() === before + 1, 'envoi depuis l\'éditeur : changeset ouvert une fois');
  ok(errs.length === 0, 'aucune erreur de page' + (errs.length ? ' : ' + errs[0] : '')); await b.close(); fs.rmSync(cf2, { force: true });
}
