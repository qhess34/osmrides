'use strict';
/* Données éditées : brouillon, barrières, zone d’attente, salle. */
// ── données éditées ──
function draft() { const g = JSON.parse(W.JSON.stringify(GM())); if (g.barriers && !Object.keys(g.barriers).length) delete g.barriers;
  if (Array.isArray(g.boardAreas) && !g.boardAreas.length) delete g.boardAreas; if (g.board && g.board.depth == null) delete g.board;
  if (g.queueEnd && !(isFinite(g.queueEnd.x) && isFinite(g.queueEnd.z))) delete g.queueEnd;
  if (g.queueEntry && !(isFinite(g.queueEntry.len) && isFinite(g.queueEntry.ang))) delete g.queueEntry; if (g.site && !Object.keys(g.site).length) delete g.site;
  if (g.look && !Object.keys(g.look).length) delete g.look; if (g.labels && !Object.keys(g.labels).length) delete g.labels; return g; }
// barrières (issue #37) : GAME.barriers = {'b<n>': {x, z, ang, len, open?, sw?}} ; anciennes clés (surcharges, ajouts) lues et converties par le moteur (barSpecs),
// réécrites au nouveau format à la première modification d'une barrière (own)
function own() { const M = GM(), B = M.barriers || {}; if (Object.keys(B).every(k => /^b[0-9]+$/.test(k)) && M.barriers) return M.barriers;
  const L = E('barSpecs(GM.barriers)'); M.barriers = {};
    for (const s of L) { const q = { x: R2(s.x), z: R2(s.z), ang: R1(s.ang), len: R2(s.len) }; if (s.open) q.open = true; if (s.sw === -1) q.sw = -1;
    M.barriers[s.key] = q; }
  return M.barriers; }
function ovrOf(g) { return own()[g.key]; }
function migrate() { // salle déduite de SITE.booth (D3) : SITE reste inchangé, la salle passe dans GAME à la sauvegarde
  const M = GM(); if (Array.isArray(M.controlRooms)) return;
  const b = E('defRoom()'); M.controlRooms = b ? [{ id: 'poste', x: R2(b.x), z: R2(b.z), angle: R1(b.angle), w: R2(b.w), d: R2(b.d), main: true }] :
    [];  // salle OSM (OSM.ctl), sinon SITE.booth
}
const applied = () => { E('reGates()'); panel(); };
// Supprimer : clé retirée de GAME (plus de barrière calculée à garder)
function deleteGate(key) { const B = own(); delete B[key]; if (!Object.keys(B).length) delete GM().barriers; sel = null; applied(); }
// Ajouter : clic sur la carte = en travers de l'allée de file la plus proche (barPlace du moteur), fermée au départ ; clé 'b<n>' (n libre le plus petit)
function addGate(p) { const B = own(); let n = 1; while (B['b' + n]) n++; const key = 'b' + n, s = E(`barPlace(${p[0]},${p[1]})`);
  B[key] = { x: R2(s.x), z: R2(s.z), ang: R1(s.ang), len: R2(clamp(s.len, .2, 20)) }; if (s.sw === -1) B[key].sw = -1; adding = null; sel = { t: 'gate', key };
    applied(); return key; }
function areaOvr() { const M = GM(); if (!areaEd()) M.boardAreas = [{ id: 'quai', pts: areaPts().map(q => [R2(q[0]), R2(q[1])]) }]; return M.boardAreas[0]; }
const areaApplied = () => { E('reBoard()'); panel(); };
function revertArea() { delete GM().boardAreas; sel = sel && sel.t === 'area' ? { t: 'area' } : sel; areaApplied(); }
function delVertex(i) { const A = areaOvr(); if (A.pts.length <= 3) return; A.pts.splice(i, 1); sel = { t: 'area' }; areaApplied(); }
function createRoom() { migrate(); const M = GM(); if (M.controlRooms.length) return; const c = E('cam');
  M.controlRooms.push({ id: 'poste', x: R2(c.x), z: R2(c.z), angle: 0, w: 3.75, d: 1.7, main: true }); sel = { t: 'room' }; panel(); }
function deleteRoom() { migrate(); GM().controlRooms.length = 0; sel = null; panel(); }
