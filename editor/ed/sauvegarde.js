'use strict';
/* Diff, sauvegarde et boutons de l’en-tête. */
// ── diff et sauvegarde ──
const summary = g => `${Object.keys((g && g.barriers) || {}).length} barrière(s) · salle : ${g && Array.isArray(g.controlRooms) ? (
  g.controlRooms.length ? g.controlRooms.map(r => `${r.id} (${r.x}, ${r.z}), ${r.angle}°, ${r.w} x ${r.d} m`).join('') : 'aucune') :
  'OSM ou SITE.booth (repli)'} · zone d'attente : ${g && g.boardAreas && g.boardAreas.length ? g.boardAreas.map(a => a.id + ', ' + a.pts.length + ' sommets').join('') :
  'calcul auto'} · travées : ${g && g.board ? g.board.depth + ' m' : 'calcul auto'} · entrée de la file : ${g && g.queueEntry ?
  g.queueEntry.len + ' m à ' + g.queueEntry.ang + '°' : 'calcul auto'} · attraction (SITE) : ${g && g.site ? Object.keys(g.site).join(', ') : 'valeurs d\'origine'}`;
async function showDiff() {
  if (!ready) return;
  const g = draft(), r = await api('/api/diff/' + site,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: g, ctx: vctx() }) });
  $('mFile').textContent = 'lieux/' + site + '.game.js'; $('modal').classList.add('on');
  $('mBefore').innerHTML = '<b>Avant</b><br>' + (orig.exists ? esc(summary(orig.game)) : 'fichier absent');
  $('mAfter').innerHTML = '<b>Après</b><br>' + esc(summary(g));
  if (!r.ok) { $('mMsg').innerHTML = '<span class="err">Refusé :<br>' + r.errors.map(esc).join('<br>') + '</span>'; $('diff').textContent = '';
    $('bSave').disabled = true; return; }
  $('mMsg').innerHTML = (r.same ? 'Aucune différence avec le fichier.' : 'Lignes retirées en rouge, ajoutées en vert.') + (r.warnings.length ?
    '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '');
  $('diff').innerHTML = r.diff.map(l => `<div class="${l.t === '+' ? 'a' : l.t === '-' ? 'r' : 'c'}">${l.t} ${esc(l.s)}</div>`).join('');
  $('bSave').disabled = r.same;
}
async function save() {
  const r = await api('/api/game/' + site, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: draft(), ctx: vctx() }) });
  if (!r.written) { $('mMsg').innerHTML = '<span class="err">Échec : ' + esc((r.errors || [r.error]).join(' ; ')) + '</span>'; return; }
  orig = r; $('mMsg').textContent = 'Enregistré : ' + r.written + '. Rien n\'est envoyé à Git : relire, puis committer soi-même.'; $('bSave').disabled = true;
  $('file').textContent = r.written + ' : présent'; window.ED.saved = (window.ED.saved || 0) + 1; etat();
}
$('bDiff').onclick = showDiff; $('bSave').onclick = save; $('bCancel').onclick = () => $('modal').classList.remove('on');
$('bReload').onclick = () => { if (!window.ED.dirty || confirm('Abandonner les modifications ?')) ouvrir(site); };
$('bMig').onclick = () => { migrate(); sel = { t: 'room' }; panel(); };
$('bAttr').onclick = () => attrOpen();
$('bJeu').onclick = () => { if (site && window.ED.dirty) { if (!confirm('Abandonner les modifications ?')) return; perime = true; } showJeu(); };
