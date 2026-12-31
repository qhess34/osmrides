'use strict';
/* Géométrie écran ⇄ monde, salle, zone d’attente, entrée de la file, aimants. */
// ── géométrie écran ⇄ monde (caméra du jeu) ──
// caméra du jeu (objet gardé jusqu'au prochain chargement du cadre) et cadre de la vue (lu une fois par image : draw et pointerdown le remettent à zéro) : latence de la carte (propriétaire 11/12)
let camO = null, vue = null;
const camJ = () => camO || (camO = E('cam'));
const view = () => { if (vue) return vue; const r = E("$('view').getBoundingClientRect()"); return vue = { x: r.left, y: r.top, w: r.width, h: r.height }; };
const toScr = (x, z) => { const c = camJ(), v = view(); return [v.x + (x - c.x) * c.s + v.w / 2, v.y + (z - c.z) * c.s + v.h / 2]; };
const toW = (cx, cy) => { const c = camJ(), v = view(); return [c.x + (cx - v.x - v.w / 2) / c.s, c.z + (cy - v.y - v.h / 2) / c.s]; };
const gates = () => E('gateList()'), rooms = () => E('ctlRooms()');
const migrated = () => Array.isArray(GM().controlRooms);
const roomPt = (r, l) => { const t = rad(r.angle); return [r.x + l[0] * Math.cos(t) - l[1] * Math.sin(t), r.z + l[0] * Math.sin(t) + l[1] * Math.cos(t)]; };
const toLocal = (r, p) => { const t = rad(r.angle), dx = p[0] - r.x, dz = p[1] - r.z;
  return [dx * Math.cos(t) + dz * Math.sin(t), -dx * Math.sin(t) + dz * Math.cos(t)]; };
const dSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l, 0, 1);
  return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const rotH = r => roomPt(r, [0, r.d / 2 + 1.4]);
// zone d'attente (D7) : polygone édité (GAME.boardAreas[0]) ou polygone calculé (boardAreaCalc, en tirets) ; la première modification le reprend dans GAME
const areaPts = () => E('boardArea()'), areaEd = () => Array.isArray(GM().boardAreas) && GM().boardAreas.length > 0;
const pipE = (P, x, z) => { let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) &&
  x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const mids = P => P.map((q, i) => { const r = P[(i + 1) % P.length]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; });
// fin de la file à raccorder (issue #24) : boardViaEnd() du moteur ; aimant : un sommet glissé ou créé se colle au point de fin de file (ou à un bord de l'allée au bout
// de la file) à moins de SNAP_PX pixels écran, sauf Alt maintenue. SNAP_PX = 11 px (demande du propriétaire : 10-12 px).
// entrée de la file (issue #39) : GAME.queueEntry={len, ang} ; queueEntry() du moteur donne le début du chemin de file OSM (o), le bout (end), le calcul et la longueur
// réellement retenue (ramenée sur une surface praticable). Appliquée à chaud (applyGame : entrée recalculée, file redessinée), sauf SITE.queue.gateAtMouth (reconstruction).
const qe = () => E('queueEntry()'), qeEd = () => !!(GM().queueEntry && typeof GM().queueEntry === 'object');
const qeEnd = (Q, v) => { const t = rad(v.ang); return [Q.o[0] + Math.cos(t) * v.len, Q.o[1] + Math.sin(t) * v.len]; };
function setQe(len, ang, now) { const Q = qe(); GM().queueEntry = { len: R2(clamp(len, 0, Q.max)), ang: R1(((ang % 360) + 540) % 360 - 180) };
  if (now) { reSel = { t: 'qe' }; reloadPreview(); } }
function revertQe() { if (!qeEd()) return; delete GM().queueEntry; reSel = { t: 'qe' }; reloadPreview(); }
// fin de la file (losange vert) : GAME.queueEnd={x, z}, glissée ; appliquée au lâcher (la file change : reconstruction)
const qf = () => E('queueEnd()'), qfEd = () => !!(GM().queueEnd && typeof GM().queueEnd === 'object');
function setQf(p) { const Q = qf(), d = Math.hypot(p[0] - Q.o[0], p[1] - Q.o[1]), k = d > Q.max ? Q.max / d : 1;
  GM().queueEnd = { x: R2(Q.o[0] + (p[0] - Q.o[0]) * k), z: R2(Q.o[1] + (p[1] - Q.o[1]) * k) }; }
const qfChemin = () => { const V = viaEnd(), w = V && pickWay(V.end, 1); return w || null; }; // chemin sous le losange (un chemin court est caché par lui)
function revertQf() { if (!qfEd()) return; delete GM().queueEnd; reSel = { t: 'qf' }; reloadPreview(); }
const SNAP_PX = 11, viaEnd = () => { try { return E('boardViaEnd()'); } catch (e) { return null; } };
function snap(q, alt) { if (alt) return null; const V = viaEnd(); if (!V) return null; const s = E('cam').s; let best = null, bd = SNAP_PX;
  for (const [t, k] of [[V.end, 'end'], [V.edges[0], 'edge'], [V.edges[1], 'edge']]) { const d = Math.hypot(q[0] - t[0], q[1] - t[1]) * s;
    if (d < bd) { bd = d; best = { p: [t[0], t[1]], k }; } if (best && best.k === 'end') break; } // le point de fin de file l'emporte sur les bords
  return best; }

// aimant des barrières (demande du propriétaire, 20/11) : bords des allées de file dessinées (edgeSnap du moteur : largeur OSM ou dessinée), SNAP_PX px écran, Alt = libre.
// Pivot : collé au bord le plus proche. Bout du vantail (piv donné) : l'angle choisi est GARDÉ (jamais de perpendiculaire imposée) ; seule la longueur s'ajuste pour que
// le bout tombe sur le bord (opposé ou autre) que croise la direction pivot → curseur, à moins de SNAP_PX px du curseur.
function barSnap(q, alt, piv) { if (alt) return null; const r = SNAP_PX / E('cam').s;
  if (!piv) { const s1 = E(`edgeSnap(${q[0]},${q[1]},${r})`); return s1 ? { p: s1.p, k: 'bar' } : null; }
  const L0 = Math.hypot(q[0] - piv[0], q[1] - piv[1]); if (L0 < .2) return null; const u = [(q[0] - piv[0]) / L0, (q[1] - piv[1]) / L0];
  const L = E(`(()=>{const f=L=>{const s=edgeSnap(${piv[0]}+${u[0]}*L,${piv[1]}+${u[1]}*L,.5);return s?s.d:9;},a=Math.max(.2,${L0 - r}),b=${L0 + r},n=60;let bL=null,bd=.3;
    for(let i=0;i<=n;i++){const L=a+(b-a)*i/n,d=f(L);if(d<bd){bd=d;bL=L;}}if(bL==null)return null;let lo=Math.max(.2,bL-(b-a)/n),hi=bL+(b-a)/n;
    for(let k=0;k<40;k++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;if(f(m1)<f(m2))hi=m2;else lo=m1;}const L=(lo+hi)/2;return f(L)<.02?L:null;})()`); // croisement du rayon avec un bord (distance au bord nulle)
  return L == null ? null : { p: [piv[0] + u[0] * L, piv[1] + u[1] * L], k: 'bar' }; }
