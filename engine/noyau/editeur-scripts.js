'use strict';
/* Fenêtre « Scripts » de l'éditeur (propriétaire, 24/12 ; docs/ref/scripts.md) : capteurs de présence posés par un clic sur la voie et scripts en blocs, écrits dans GAME.site.scripts.
   Zones, rails et état en direct : scriptsEd() (engine/noyau/scripts.js). Pendant que le jeu tourne, le bloc en cours est encadré, sa raison d'attendre est écrite et les capteurs s'allument.
   Un capteur se glisse le long de la voie ; un clic dessus ouvre sa fenêtre. X = outils de l'éditeur (editor/ed/). */
(function () {
  let X = null, undo = [], glisse = null, timer = 0; const $ = id => document.getElementById(id), esc = s => X.esc(s), cp = v => JSON.parse(JSON.stringify(v));
  const R = () => { const s = cp((X.GM().site || {}).scripts || {}); s.capteurs = s.capteurs || []; s.liste = s.liste || []; return s; };
  const J = () => { try { return cp(X.E('scriptsEd()')); } catch (e) { return { zones: [], rails: [], lifts: [], occ: {}, etat: {} }; } };
  const ecrit = r => X.siteChange(s => { const o = {}; if (r.capteurs.length) o.capteurs = r.capteurs; if (r.liste.length) o.liste = r.liste; if (Object.keys(o).length) s.scripts = o; else delete s.scripts; });
  function maj(fn) { const a = R(), r = cp(a); if (fn(r) === false) return; undo.push(a); if (undo.length > 30) undo.shift(); ecrit(r); rendre(); }
  const neuf = (L, p) => { let n = 1; while (L.some(o => o.id === p + n)) n++; return p + n; }, nom = v => String(v).replace(/[\u0000-\u001f<>"\\]/g, '').trim().slice(0, 40);
  const voie = p => cp(X.E('(q=>({x:q.x,z:q.z,y:q.y,k:Math.hypot(q.x-(' + +p[0] + '),q.z-(' + +p[1] + '))}))(scrVoie(' + +p[0] + ',' + +p[1] + '))'));
  // ── blocs : chemin '2.a.0' = bloc 0 du « alors » du bloc 2 ──
  function lieu(o, ch) { let L = o.blocs; const t = ch.split('.'); for (let i = 0; i + 2 < t.length; i += 2) L = L[+t[i]][t[i + 1] === 'a' ? 'alors' : 'sinon']; return { L, i: +t[t.length - 1] }; }
  const opt = (v, t, sel) => '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>';
  // liste de choix ; une valeur qui n'existe plus (rail renommé, zone retirée) reste affichée « introuvable »
  const liste = (k, L, v, at) => '<select data-k="' + k + '" ' + (at || '') + '>' + L.map(q => opt(q[0], q[1], v)).join('') + (L.some(q => q[0] === v) ? '' : opt(v, 'introuvable', v)) + '</select>';
  const objets = (r, j) => r.capteurs.map(c => ['capteur:' + c.id, c.name]).concat(j.zones.map(z => ['zone:' + z.id, z.name]), j.rails.map(q => ['rail:' + q.id, q.name]));
  function cond(q, r, j) { const o = q.t + ':' + (q.c || q.z || q.r), ra = q.t === 'rail' && j.rails.find(a => a.id === q.r);
    return liste('co', objets(r, j), o) + (q.t === 'rail' ? ' en position ' + liste('cp', (ra ? ra.pos : []).map(p => [p, p]), q.p) : ' ' + liste('ce', q.t === 'zone' ? [['libre', 'libre'], ['occupe', 'occupé'], ['arret', 'occupé, véhicule arrêté']] : [['libre', 'libre'], ['occupe', 'occupé']], q.e)); }
  const condNeuve = (v, j) => { const [t, id] = v.split(':'); if (t === 'rail') { const a = j.rails.find(q => q.id === id); return { t, r: id, p: a ? a.pos[0] : '' }; } return t === 'zone' ? { t, z: id, e: 'libre' } : { t, c: id, e: 'libre' }; };
  const sec = b => '<input type="number" data-k="s" min="0.1" max="600" step="0.5" value="' + b.s + '" style="width:70px"> s';
  function texte(b, r, j) {
    if (b.b === 'rail') { const a = j.rails.find(q => q.id === b.r); return 'mettre ' + liste('r', j.rails.map(q => [q.id, q.name]), b.r) + ' en position ' + liste('p', (a ? a.pos : []).map(p => [p, p]), b.p); }
    if (b.b === 'frein') return liste('e', [['serre', 'activer'], ['lache', 'désactiver'], ['un', 'laisser passer un seul véhicule']], b.e) + ' : ' + liste('z', j.zones.filter(z => z.frein).map(z => [z.id, z.name]), b.z);
    if (b.b === 'lift') return liste('e', [['arret', 'arrêter'], ['marche', 'remettre en marche']], b.e) + ' : ' + liste('l', j.lifts.map(q => [q.id, q.name]), b.l);
    if (b.b === 'moteur') { const M = j.zones.filter(z => z.moteur && z.moteur.length), z = M.find(q => q.id === b.z), O = { av: 'faire avancer', ar: 'faire reculer', stop: 'arrêter' };
      return liste('e', (z ? z.moteur : []).map(k => [k, O[k]]), b.e) + ' au ' + liste('z', M.map(q => [q.id, q.name]), b.z) + ' pendant ' + sec(b); }
    if (b.b === 'attends') return 'attendre ' + sec(b);
    return (b.b === 'jusqua' ? 'attendre : ' : 'si ') + cond(b.si, r, j); }
  const ajout = (ch, r, j) => '<select data-add="' + ch + '"><option value="">Ajouter un bloc…</option>' + (j.rails.length ? '<option value="rail">Rail : changer de position</option>' : '') + (j.zones.some(z => z.frein) ? '<option value="frein">Frein : activer, désactiver</option>' : '') +
    (j.zones.some(z => z.moteur && z.moteur.length) ? '<option value="moteur">Frein : avancer, reculer, arrêter pendant un temps</option>' : '') + (j.lifts.length ? '<option value="lift">Lift : arrêter, remettre en marche</option>' : '') + '<option value="attends">Attendre un temps</option>' + (objets(r, j).length ? '<option value="jusqua">Attendre un capteur, une zone, un rail</option><option value="si">Si … sinon …</option>' : '') + '</select>';
  function blocs(L, ch, r, j) { return L.map((b, i) => { const c = ch + i; return '<div class="scb" data-ch="' + c + '"><div class="scl"><span class="sct">' + texte(b, r, j) + '</span><span class="scx"><button data-mv="-1"' + (i ? '' : ' disabled') + ' title="Monter">Monter</button><button data-mv="1"' + (i < L.length - 1 ? '' : ' disabled') + ' title="Descendre">Descendre</button><button data-del="1">Retirer</button></span></div><div class="scq"></div>' +
      (b.b === 'si' ? '<div class="scs">' + blocs(b.alors, c + '.a.', r, j) + '</div><div>sinon</div><div class="scs">' + blocs(b.sinon, c + '.s.', r, j) + '</div>' : '') + '</div>'; }).join('') + ajout(ch, r, j); }
  function quand(q, r, j) { return 'Quand ' + liste('q', [['depart', 'les scripts démarrent']].concat(r.capteurs.length ? [['arrive', 'un véhicule passe au capteur'], ['quitte', 'un véhicule a quitté le capteur']] : [], j.zones.length ? [['entre', 'entrée d\'un véhicule dans la zone (frein, gare, lift)'], ['sort', 'sortie d\'un véhicule de la zone (frein, gare, lift)'], ['arret', 'arrêt d\'un véhicule dans la zone (frein, gare, lift)']] : []), q.q, 'data-q="1"') +
    (q.q === 'depart' ? '' : ' ' + ('z' in q ? liste('z', j.zones.map(z => [z.id, z.name]), q.z, 'data-q="1"') : liste('c', r.capteurs.map(c => [c.id, c.name]), q.c, 'data-q="1"'))); }
  const CSS = '<style>#scriptsBox .scp{border:1px solid var(--line);border-radius:8px;padding:8px;margin:8px 0}#scriptsBox .scb{border-left:3px solid var(--line);padding:4px 0 4px 8px;margin:4px 0}#scriptsBox .scb.on{border-color:var(--gold);background:#4a4a2a55}' +
    '#scriptsBox .scl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between}#scriptsBox .scs{margin-left:14px}#scriptsBox .scq{color:var(--gold);font-size:12px}#scriptsBox .scx button{min-height:28px;padding:2px 7px;font-size:12px}#scriptsBox select{max-width:210px}' +
    '#scriptsBox .scc{display:flex;gap:6px;align-items:center;margin:4px 0}#scriptsBox .scc input{flex:1;min-width:0}#scriptsBox .scv{width:10px;height:10px;border-radius:50%;background:#444c66;flex:none}#scriptsBox .scv.on{background:#6fd08c}</style>';
  // ── simulation (engine/noyau/scripts-simulation.js) : un véhicule fictif avancé à la main, freins et lifts en rouge ou en vert, actions écrites ; l'état est dans le jeu ouvert ──
  let simI = 0; const simOn = () => { try { return !!X.E('!!SIM'); } catch (e) { return false; } }, simVue = () => cp(X.E('simVue()')), FEU = { serre: '#d9483b', av: '#4fc27a', ar: '#e0a03a', '': '#4fc27a' };
  const KC = { rouge: '#e8786c', vert: '#6fd08c', capteur: '#c9ced8', rail: '#8fb8e8', tenu: '#f2c14e' };
  function simHTML(j) { if (!simOn()) return '<div class="row"><button id="siOn">Simuler les scripts</button></div>'; const v = simVue(), o = v.V[simI] || v.V[simI = 0], B = v.nom.toLowerCase();
    return '<div class="scp" id="simBox"><b>Simulation</b><p class="note">Glissez le ' + B + ' (en jaune) le long de la voie, ou utilisez le curseur. Frein ou lift en rouge : activé, il retient ; en vert : il laisse passer. La partie n\'est pas touchée ; vitesses, cantons et verrous ne sont pas simulés.' + (j.coupe0 ? ' Dans le jeu, vos scripts sont arrêtés pour l\'instant : ' + esc(j.coupe0) + '.' : '') + '</p>' +
      (v.V.length > 1 ? '<div class="row">' + v.V.map(q => '<button data-siv="' + q.i + '"' + (q.i === o.i ? ' class="go"' : '') + '>' + esc(q.name) + '</button>').join('') + '</div>' : '') +
      '<input type="range" id="siS" min="0" max="' + v.L.toFixed(1) + '" step="0.25" value="' + o.s.toFixed(2) + '" style="width:100%"><div class="row"><button id="siM">Avancer de 1 m</button><button id="siVa"></button><button id="siAdd"' + (v.V.length >= v.max ? ' disabled' : '') + '>Ajouter un ' + B + '</button></div>' +
      '<div class="row"><button id="siRe">Recommencer</button><button id="siOff">Fermer la simulation</button><button id="siPq" hidden>Passer quand même</button></div><p id="siTenu" style="color:var(--gold);margin:4px 0"></p><div id="siZ" style="display:flex;flex-wrap:wrap;gap:4px"></div><div id="siLog" style="max-height:130px;overflow:auto;font-size:12px;margin-top:6px"></div></div>'; }
  function simLie(B) { const on = (id, f) => { const b = $(id); if (b) b.onclick = f; }; on('siOn', () => { simI = 0; X.E('simOuvre()'); rendre(); }); if (!simOn()) return;
    on('siOff', () => { X.E('simFerme()'); rendre(); }); on('siRe', () => { simI = 0; X.E('simOuvre()'); rendre(); }); on('siAdd', () => { X.E('simAjoute()'); simI = simVue().V.length - 1; rendre(); });
    on('siM', () => { X.E('simAvance(' + simI + ',1)'); simMaj(); }); on('siPq', () => { X.E('simAvance(' + simI + ',1,true)'); simMaj(); }); on('siVa', () => { X.E('SIM.V[' + simI + '].va=!SIM.V[' + simI + '].va'); simMaj(); });
    for (const b of B.querySelectorAll('[data-siv]')) b.onclick = () => { simI = +b.dataset.siv; rendre(); };
    const s = $('siS'); s.oninput = () => { const v = simVue(), o = v.V[simI], d = +s.value - o.s; X.E(d > 0 ? 'simAvance(' + simI + ',' + d + ')' : 'simPose(' + simI + ',' + +s.value + ')'); simMaj(); }; simMaj(); }
  function simMaj() { if (!$('siLog') || !simOn()) return; const v = simVue(), o = v.V[simI]; if (!o) return; if (document.activeElement !== $('siS') || o.va) $('siS').value = o.s; $('siVa').textContent = o.va ? 'Arrêter' : 'Avancer tout seul'; $('siTenu').textContent = o.tenu ? o.name + ' retenu : ' + o.tenu + '.' : ''; $('siPq').hidden = !o.tenu;
    $('siZ').innerHTML = v.Z.filter(z => z.id !== 'St').map(z => '<span style="border-radius:4px;padding:2px 6px;font-size:12px;color:#10151c;background:' + FEU[z.e] + '">' + esc(z.name) + '</span>').join('');
    $('siLog').innerHTML = v.log.slice(-14).reverse().map(q => '<div style="color:' + KC[q.k] + '">' + String(q.t.toFixed(1)).replace('.', ',') + ' s · ' + esc(q.m) + '</div>').join(''); }
  let simT = 0; setInterval(() => { if (!X || !simOn()) { simT = 0; return; } const t = performance.now(), dt = simT ? Math.min(.5, (t - simT) / 1000) : 0; simT = t; try { X.E('simTemps(' + dt + ')'); simMaj(); } catch (e) { console.error(e); } }, 100);
  function rendre() { const B = $('scriptsBox'); if (!B || !X) return; const r = R(), j = J();
    B.innerHTML = CSS + '<h3>Capteurs</h3>' + r.capteurs.map(c => '<div class="scc" data-c="' + c.id + '"><span class="scv"></span><input type="text" maxlength="40" value="' + esc(c.name) + '"><button data-voir="1">Voir</button><button data-sup="1">Supprimer</button></div>').join('') +
      '<div class="row"><button id="scCap">' + (glisse === 'pose' ? 'Cliquez la voie sur la carte…' : 'Poser un capteur sur la voie') + '</button><button id="scUndo"' + (undo.length ? '' : ' disabled') + '>Annuler</button></div><h3>Scripts</h3><p class="note" id="scEtat"></p>' + simHTML(j) +
      r.liste.map(o => '<div class="scp" data-s="' + o.id + '"><div class="scc"><input type="text" data-nom="1" maxlength="40" value="' + esc(o.name) + '"><label><input type="checkbox" data-off="1" style="flex:none;width:auto"' + (o.off ? '' : ' checked') + '> actif</label><button data-sup="1">Supprimer</button></div><div>' + quand(o.quand, r, j) + '</div>' + blocs(o.blocs, '', r, j) + '</div>').join('') +
      '<div class="row"><button id="scNeuf">Nouveau script</button></div><p class="note" id="scMsg"></p><p class="note">Les sécurités restent maîtres : un rail ne bouge pas sous un train et un véhicule ne part pas vers une section occupée ; le bloc attend. Les scripts ne sont actifs que si le pupitre est en Auto ; en Manuel, ils s\'arrêtent, freins et lifts reprennent leur marche ordinaire.</p>';
    lie(B, j); simLie(B); direct(); }
  const utilise = (r, id) => JSON.stringify(r.liste).includes('"c":"' + id + '"');
  function supprime(id) { const r = R(), c = r.capteurs.find(q => q.id === id); if (utilise(r, id)) { const m = $('scMsg'); if (m) m.textContent = '« ' + c.name + ' » sert dans un script : retirez-le d\'abord du script.'; return false; } maj(q => { q.capteurs = q.capteurs.filter(a => a.id !== id); }); return true; }
  function poser() { glisse = 'pose'; rendre(); X.pick(p => { glisse = null; const v = voie(p); if (v.k > 6) { rendre(); $('scMsg').textContent = 'Trop loin de la voie : cliquez sur la voie.'; return; } // m (ESTIMÉ)
    maj(r => { const id = neuf(r.capteurs, 'c'); r.capteurs.push({ id, name: 'Capteur ' + id.slice(1), x: X.R2(v.x), z: X.R2(v.z), y: X.R2(v.y) }); }); }); }
  const blocNeuf = (t, r, j) => { const o = objets(r, j)[0]; return t === 'rail' ? { b: t, r: j.rails[0].id, p: j.rails[0].pos[0] } : t === 'frein' ? { b: t, z: j.zones.find(z => z.frein).id, e: 'serre' } : t === 'lift' ? { b: t, l: j.lifts[0].id, e: 'arret' } : t === 'moteur' ? (z => ({ b: t, z: z.id, e: z.moteur[0], s: 2 }))(j.zones.find(z => z.moteur && z.moteur.length)) : t === 'attends' ? { b: t, s: 2 } : t === 'jusqua' ? { b: t, si: condNeuve(o[0], j) } : { b: 'si', si: condNeuve(o[0], j), alors: [], sinon: [] }; };
  function lie(B, j) {
    $('scCap').onclick = poser; $('scUndo').onclick = () => { const a = undo.pop(); if (a) { ecrit(a); rendre(); } };
    $('scNeuf').onclick = () => maj(r => { const id = neuf(r.liste, 's'); r.liste.push({ id, name: 'Script ' + id.slice(1), quand: r.capteurs.length ? { q: 'arrive', c: r.capteurs[0].id } : j.zones.some(z => z.frein) ? { q: 'entre', z: j.zones.find(z => z.frein).id } : { q: 'depart' }, blocs: [] }); });
    for (const d of B.querySelectorAll('.scc[data-c]')) { const id = d.dataset.c, i = d.querySelector('input');
      i.onchange = () => { const n = nom(i.value); maj(r => { if (!n) return; r.capteurs.find(c => c.id === id).name = n; }); };
      d.querySelector('[data-voir]').onclick = () => { const c = R().capteurs.find(q => q.id === id); X.focus(c.x, c.z); }; d.querySelector('[data-sup]').onclick = () => supprime(id); }
    for (const P of B.querySelectorAll('.scp[data-s]')) { const sid = P.dataset.s, o = r => r.liste.find(q => q.id === sid);
      const n = P.querySelector('[data-nom]'); n.onchange = () => maj(r => { const v = nom(n.value); if (v) o(r).name = v; });
      P.querySelector('[data-off]').onchange = e => maj(r => { if (e.target.checked) delete o(r).off; else o(r).off = true; });
      P.querySelector(':scope>.scc [data-sup]').onclick = () => maj(r => { r.liste = r.liste.filter(q => q.id !== sid); });
      for (const s of P.querySelectorAll('[data-q]')) s.onchange = () => maj(r => { const q = o(r).quand; if (s.dataset.k !== 'q') { q[s.dataset.k] = s.value; return; }
        o(r).quand = s.value === 'depart' ? { q: 'depart' } : ['entre', 'sort', 'arret'].includes(s.value) ? { q: s.value, z: q.z || (j.zones.find(z => z.frein) || j.zones[0]).id } : { q: s.value, c: q.c || r.capteurs[0].id }; });
      for (const s of P.querySelectorAll('[data-add]')) s.onchange = () => maj(r => { if (!s.value) return false; const t = s.dataset.add; lieu(o(r), t + '0').L.push(blocNeuf(s.value, r, j)); });
      for (const D of P.querySelectorAll('.scb')) { const ch = D.dataset.ch, l = D.querySelector(':scope>.scl');
        for (const c of l.querySelectorAll('[data-k]')) c.onchange = () => maj(r => { const q = lieu(o(r), ch), b = q.L[q.i], k = c.dataset.k, v = c.value;
          if (k === 's') b.s = X.clamp(Math.round(+v * 10) / 10 || .1, .1, 600); else if (k === 'co') b.si = condNeuve(v, j); else if (k === 'cp') b.si.p = v; else if (k === 'ce') b.si.e = v;
          else { b[k] = v; if (k === 'r') b.p = j.rails.find(a => a.id === v).pos[0]; if (k === 'z' && b.b === 'moteur') { const M = j.zones.find(q => q.id === v).moteur; if (!M.includes(b.e)) b.e = M[0]; } } });
        for (const m of l.querySelectorAll('[data-mv]')) m.onclick = () => maj(r => { const q = lieu(o(r), ch), b = q.L.splice(q.i, 1)[0]; q.L.splice(q.i + +m.dataset.mv, 0, b); });
        l.querySelector('[data-del]').onclick = () => maj(r => { const q = lieu(o(r), ch); q.L.splice(q.i, 1); }); } } }
  const r0 = () => R().liste;
  // état en direct : bloc en cours, raison d'attendre, capteurs allumés
  function direct() { const B = $('scriptsBox'); if (!B || !B.offsetParent) return; const j = J(), m = $('scEtat'); if (m) m.textContent = !r0().length ? '' : simOn() ? 'Simulation en cours : le bloc encadré est celui de la simulation.' : j.coupe ? 'Scripts arrêtés : ' + j.coupe + '.' : 'Scripts actifs (pupitre en Auto).';
    for (const d of B.querySelectorAll('.scc[data-c]')) d.querySelector('.scv').classList.toggle('on', !!j.occ[d.dataset.c]);
    for (const P of B.querySelectorAll('.scp[data-s]')) { const e = j.etat[P.dataset.s] || {}; for (const D of P.querySelectorAll('.scb')) { const on = D.dataset.ch === e.ch; D.classList.toggle('on', on); D.querySelector(':scope>.scq').textContent = on ? e.q || '' : ''; } } }
  const S0 = () => { const s = X.getSel(); return s && s.t === 'secScripts' && s.c ? R().capteurs.find(c => c.id === s.c) : null; };
  T2ZEditeur.section({ id: 'secScripts', bloc: 'acces', sous: 'Scripts et capteurs', box: 'scriptsBox',
    panel(x) { X = x; if (!timer) timer = setInterval(() => { try { direct(); } catch (e) { } }, 300); try { rendre(); } catch (e) { $('scriptsBox').innerHTML = '<p class="err">Fenêtre « Scripts » illisible : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); } },
    selHTML(x) { X = x; const c = S0(); return !c ? '<div><b>Scripts et capteurs</b></div>' : '<div><b>Capteur</b></div><div class="row"><input id="scNom" type="text" maxlength="40" value="' + esc(c.name) + '"></div><div class="row"><button id="scOuvre">Ouvrir les scripts</button><button id="scSup"' + (utilise(R(), c.id) ? ' disabled title="Ce capteur sert dans un script"' : '') + '>Supprimer</button></div><p class="note">Glissez le capteur le long de la voie.</p>'; },
    selBind(x) { X = x; const c = S0(); if (!c || !$('scNom')) return; $('scNom').onchange = () => { const n = nom($('scNom').value); if (n) maj(r => { r.capteurs.find(q => q.id === c.id).name = n; }); };
      $('scOuvre').onclick = () => { X.setSel({ t: 'bloc', b: 'secScripts' }); X.panel(); X.openSel(); }; $('scSup').onclick = () => { if (supprime(c.id)) { X.closeSel(); X.setSel(null); X.panel(); } }; },
    fenetre: s => s.sim != null, // glisser un véhicule simulé : la fenêtre « Scripts » reste
    hit(p, tol, x) { X = x; if (simOn()) for (const v of simVue().V) if (v.pts.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.max(1.2, tol))) { simI = v.i; return { t: 'secScripts', sim: v.i }; } for (const c of R().capteurs) if (Math.hypot(p[0] - c.x, p[1] - c.z) < tol * 1.2) return { t: 'secScripts', c: c.id }; return null; },
    drag(p, x) { X = x; const s = X.getSel(); if (s && s.sim != null) { X.E('simVers(' + s.sim + ',' + +p[0] + ',' + +p[1] + ')'); simMaj(); return; } if (!s || !s.c) return; const v = voie(p); glisse = { id: s.c, x: X.R2(v.x), z: X.R2(v.z), y: X.R2(v.y) }; },
    end(d, x) { X = x; const g = glisse; glisse = null; if (g && g.id) maj(r => { Object.assign(r.capteurs.find(c => c.id === g.id), { x: g.x, z: g.z, y: g.y }); }); },
    tap(d) { if (d.sim != null) return false; },
    draw(P, oc, x) { X = x; if (simOn()) { const v = simVue(), W0 = Math.max(4, 1.3 * X.E('cam').s), tr = (L, c, w) => { oc.strokeStyle = c; oc.lineWidth = w; oc.beginPath(); L.forEach((q, i) => { const a = P(q[0], q[1]); i ? oc.lineTo(a[0], a[1]) : oc.moveTo(a[0], a[1]); }); oc.stroke(); }; oc.save();
        for (const z of v.Z) if (z.id !== 'St') { tr(z.pts, '#0b1120', W0 + 3); tr(z.pts, FEU[z.e], W0); } oc.lineCap = 'round'; oc.font = '600 12px system-ui';
        for (const o of v.V) { tr(o.pts, '#0b1120', W0 * 1.5 + 4); tr(o.pts, o.i === simI ? '#f2c14e' : '#c9b27a', W0 * 1.5); const q = P(o.pts[0][0], o.pts[0][1]); oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(o.name, q[0] + 12, q[1] - 10); oc.fillStyle = '#ffe9a8'; oc.fillText(o.name, q[0] + 12, q[1] - 10); } oc.restore(); }
      const C = R().capteurs; if (!C.length) return; const occ = J().occ, s = X.getSel(); oc.save(); oc.font = '600 11px system-ui';
      for (const c0 of C) { const c = glisse && glisse.id === c0.id ? glisse : c0, q = P(c.x, c.z); oc.beginPath(); oc.arc(q[0], q[1], 6, 0, 7); oc.fillStyle = occ[c0.id] ? '#6fd08c' : '#c9ced8'; oc.fill(); oc.lineWidth = s && s.c === c0.id ? 3 : 1.5; oc.strokeStyle = s && s.c === c0.id ? '#f2c14e' : '#0b1120'; oc.stroke();
        oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(c0.name, q[0] + 10, q[1] + 4); oc.fillStyle = '#e8ebf2'; oc.fillText(c0.name, q[0] + 10, q[1] + 4); } oc.restore(); } });
})();
