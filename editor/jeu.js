'use strict';
/* Éditeur OSMrides — écran « Jeu » (propriétaire 04/12 ; docs/ref/editeur-general.md) : étage au-dessus de l'éditeur d'une attraction, ouvert au lancement et par le bouton « Jeu ».
   Pour chaque lieu du dépôt de jeu : attractions du jeu (registre du catalogue lieux/index.js, données seules : ordre du menu, nom = name OSM de la relation) avec Modifier, Réimporter depuis OSM, Supprimer
   (retirée du registre après confirmation ; fichiers supprimés seulement sur une seconde confirmation distincte) ; « Nouvelle attraction depuis OSM » (relation type=site désignée par son
   identifiant, une adresse OSM collée ou une recherche par nom, sans dépendre de la carte affichée) ; réglages généraux (horaires du lieu). « Nouveau lieu » : dossier et lieu.js.
   Le navigateur télécharge depuis OSM (le serveur local peut être sans DNS) ; le serveur valide et écrit (editor/server.js). Aucun nom de lieu ni d'attraction ici. */
(function () {
  const T = window.T2ZEd, S = window.T2ZSchema, $ = id => document.getElementById(id), esc = T.esc, api = T.api;
  const put = (u, b) => api(u, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }), post = (u, b) => api(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const ED = () => window.ED;
  let J = null, msg = {}; // J : GET /api/jeu ; msg : dernier message par lieu
  const slug = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  // registre du lieu = `elements` de son entrée du CATALOGUE lieux/index.js (décision du propriétaire 04/12) ; à défaut (migration) `elements` d'un lieu.js de la version précédente
  // de cet écran, sinon liste déduite des fichiers <el>.js (nom = `name` OSM de la relation de la fiche, sinon SITE.title) ; écrit dans le catalogue à la première modification
  const catL = L => { const C = J.catalogue && J.catalogue.cat; return C ? C.lieux.find(x => x.type + '/' + x.id === L.id) : null; };
  const vieux = L => L.lieu.lieu && Array.isArray(L.lieu.lieu.elements) ? L.lieu.lieu.elements : null;
  const reg = L => { const c = catL(L); return c && Array.isArray(c.elements) ? c.elements : vieux(L); };
  const liste = L => reg(L) || L.els.filter(e => e.js).map(e => Object.assign({ id: e.id, nom: e.relNom || e.title || e.id }, e.rel ? { rel: e.rel } : {}));
  const CAT = 'lieux/index.js';
  const lieuOf = id => J.lieux.find(L => L.id === id);

  async function show() { J = await api('/api/jeu'); render(); ED().jeu = { data: () => J, msg: () => msg }; }
  function render() {
    const h = [`<h2 style="color:var(--gold);margin:0 0 4px">Jeu</h2><p class="note">Moteur du jeu : <b>${esc(J.moteur || 'non lu')}</b> (<code>MOTEUR</code> de <code>jeu.html</code> : version du moteur et de l'éditeur, changée à l'adoption d'une version). Rien n'est envoyé à Git : relire puis committer soi-même.</p>`];
    const K = J.catalogue || {};
    for (const w of J.avertissements || []) h.push(`<p class="err" role="alert" data-avert><b>Écriture impossible dans <code>${esc(w.dossier)}</code>.</b> ${esc(w.message)}. Tant que ce n'est pas corrigé, rien ne peut y être enregistré (réglages, fiche d'import, données OSM).</p>`);
    if (K.error) h.push(`<p class="err">${CAT} illisible (${esc(K.error)}) : registre en lecture seule.</p>`);
    else if (K.code) h.push(`<p class="warn">${CAT} contient encore du code (<code>${esc(K.code.split('\n')[0].slice(0, 90))}…</code>) : l'éditeur le lit mais ne l'écrit pas. Côté jeu : ne garder dans ce fichier que <code>const TYPES</code> et <code>const LIEUX</code> (modèle <code>tools/jeu/choix.js</code>, docs/ref/editeur-general.md).</p>`);
    for (const L of J.lieux) h.push(lieuHTML(L));
    h.push(`<section><h2>Nouveau lieu</h2><div id="nlBox">${nlHTML()}</div></section>`);
    $('jeuBox').innerHTML = h.join(''); bind();
  }
  function lieuHTML(L) {
    const R = reg(L), A = liste(L), ids = new Set(A.map(e => e.id)), hors = L.els.filter(e => !ids.has(e.id)), file = 'lieux/' + L.id + '/lieu.js', nom = catL(L) ? catL(L).nom : L.lieu.lieu && L.lieu.lieu.nom;
    const ofE = id => L.els.find(e => e.id === id) || {};
    const rows = A.map((e, i) => { const f = ofE(e.id);
      const rel = e.rel || f.rel;
      return `<div class="el" data-l="${L.id}" data-e="${e.id}"><span class="k"><b data-nom>${esc(e.nom)}</b> <code>${esc(e.id)}</code> ${rel ? '<span class="tag t-osm" title="Nom = name de la relation OSM type=site">OSM r' + rel + '</span>' : '<span class="tag t-est" title="Relation OSM inconnue : nom repris tel quel">relation OSM inconnue</span>'}
        ${f.game ? '<span class="tag t-mod">game.js</span>' : ''}${f.spec ? '' : ' <span class="tag t-est">sans fiche d\'import</span>'}</span>
        <button data-act="up" ${i ? '' : 'disabled'}>Monter</button><button data-act="down" ${i < A.length - 1 ? '' : 'disabled'}>Descendre</button>
        ${rel ? '<button data-act="osm" title="Relire le nom (name) de la relation OSM">Relire le nom dans OSM</button>' : ''}<button data-act="edit" class="go">Modifier</button><button data-act="imp" ${f.spec ? '' : 'disabled'}>Réimporter depuis OSM</button><button data-act="del" class="bad">Supprimer</button></div>`; }).join('');
    const hr = hors.map(f => `<div class="el hors" data-l="${L.id}" data-e="${f.id}"><span class="k"><code>${esc(f.id)}</code> ${f.js ? '<span class="tag t-est">hors du jeu</span>' : '<span class="tag t-orph">en préparation : configuration <code>' + esc(f.id) + '.js</code> à écrire</span>'}
        ${f.data ? '<span class="tag">données OSM</span>' : ''}${f.spec ? '<span class="tag">fiche</span>' : ''}</span>${f.js ? '<button data-act="add" class="go">Remettre dans le jeu</button>' : ''}<button data-act="rm" class="bad">Supprimer les fichiers</button></div>`).join('');
    const H = L.lieu.lieu && L.lieu.lieu.hours, o = H ? H.open : S.LIEU_DEF.open, c = H ? H.close : S.LIEU_DEF.close;
    const opts = v => { const t = []; for (let m = 6 * 60; m < 24 * 60; m += 30) t.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')); if (!t.includes(v)) t.push(v); return t.sort().map(x => `<option${x === v ? ' selected' : ''}>${x}</option>`).join(''); };
    return `<section class="lieu" data-l="${L.id}"><h2>Lieu ${nom ? esc(nom) + ' ' : ''}<code style="text-transform:none">${esc(L.id)}</code></h2>
      ${L.lieu.error ? `<p class="err">${esc(file)} illisible (${esc(L.lieu.error)}) : rien n'y sera écrit avant correction.</p>` : ''}
      <h3>Attractions du jeu</h3>
      <p class="note">${catL(L) && Array.isArray(catL(L).elements) ? 'Ordre du menu du jeu : registre du catalogue <code>' + CAT + '</code> ; nom affiché = <code>name</code> de la relation OSM <code>type=site</code> (relu par « Relire le nom dans OSM » ; se corrige dans OSM).' : R ? 'Registre repris de <code>' + esc(file) + '</code> (version précédente), écrit dans <code>' + CAT + '</code> à la première modification.' : 'Lieu absent du catalogue <code>' + CAT + '</code> : liste déduite des fichiers <code>&lt;el&gt;.js</code>, écrite dans le catalogue à la première modification.'}</p>
      <div class="list" style="max-height:none">${rows || '<p class="note">Aucune attraction dans le jeu.</p>'}</div>
      ${hr ? '<h3>Hors du jeu</h3><p class="note">Fichiers présents dans le lieu mais absents du menu du jeu.</p>' + hr : ''}
      <div class="row"><button data-new="${L.id}" class="go">Nouvelle attraction depuis OSM</button></div>
      <h3>Réglages généraux</h3>
      <div class="fld${H ? ' mod' : ''}"><span>Ouverture du lieu</span><select data-h="open">${opts(o)}</select><span></span></div>
      <div class="fld${H ? ' mod' : ''}"><span>Fermeture du lieu</span><select data-h="close">${opts(c)}</select><button data-h="rev" ${H ? '' : 'disabled'} title="Retirer le réglage (horaires du moteur, ${S.LIEU_DEF.open} à ${S.LIEU_DEF.close})">Origine</button></div>
      <p class="note">Horaires communs à toutes les attractions du lieu (<code>${esc(file)}</code>) : l'horloge du jeu tourne de l'ouverture à la fermeture (salaires, affluence, bilan) ; ${S.LIEU_MIN / 60} h au moins (ESTIMÉ). Aucun équivalent OSM lu (<code>opening_hours</code> du parc : à décider).</p>
      <p class="note" data-msg>${msg[L.id] || ''}</p></section>`;
  }
  // écriture de lieu.js (relation, emprise, horaires) ; validée par le serveur (editor/schema.js validateLieu) ; `nom` et `elements` d'une version précédente n'y sont plus écrits
  const lieuMsg = r => r.errors ? '<span class="err">Refusé : ' + esc(r.errors.join(' ; ')) + '</span>' : 'Enregistré : <code>' + esc(r.written) + '</code>. Tant que rien n\'est commité : <code>git diff ' + esc(r.written) + '</code>, et <code>git restore ' + esc(r.written) + '</code> pour revenir.';
  async function writeLieu(lid, fn, garder) {
    const L = lieuOf(lid); if (L.lieu.error) { msg[lid] = '<span class="err">lieu.js illisible : rien écrit.</span>'; return render(); }
    const o = L.lieu.lieu || {}, n = {}; for (const k of S.LIEU_KEYS) if (k in o) n[k] = JSON.parse(JSON.stringify(o[k]));
    fn(n); if (n.hours === null) delete n.hours;
    const r = await put('/api/lieu/' + lid, { lieu: n }); if (!garder) msg[lid] = lieuMsg(r);
    await show(); return !r.errors;
  }
  // écriture du registre : catalogue lieux/index.js entier (types, lieux, attractions) ; validé par le serveur (validateCat : <el>.js présent, identifiants uniques dans le jeu)
  async function writeReg(lid, fn) {
    const L = lieuOf(lid), K = J.catalogue || {}, C = K.cat ? JSON.parse(JSON.stringify(K.cat)) : { types: [], lieux: [] }, [t, l] = lid.split('/');
    if (!C.types.some(x => x.id === t)) C.types.push({ id: t, nom: (S.TYPES_LIEU.find(x => x[0] === t) || [t, t])[1] });
    let e = C.lieux.find(x => x.type === t && x.id === l); if (!e) C.lieux.push(e = { type: t, id: l, nom: (L.lieu.lieu && L.lieu.lieu.nom) || l, elements: null });
    if (!Array.isArray(e.elements)) e.elements = liste(L).map(x => Object.assign({ id: x.id, nom: x.nom }, x.rel ? { rel: x.rel } : {}));
    fn(e.elements);
    const r = await put('/api/catalogue', { cat: C }); msg[lid] = lieuMsg(r);
    if (!r.errors && L.lieu.lieu && ('elements' in L.lieu.lieu || 'nom' in L.lieu.lieu)) await writeLieu(lid, () => { }, true); // migration : registre retiré de lieu.js
    else await show(); return !r.errors;
  }
  function bind() {
    const B = $('jeuBox');
    for (const b of B.querySelectorAll('.el button')) b.onclick = () => act(b.closest('.el').dataset.l, b.closest('.el').dataset.e, b.dataset.act);
    for (const s of B.querySelectorAll('section.lieu')) {
      const lid = s.dataset.l, hs = () => ({ open: s.querySelector('[data-h=open]').value, close: s.querySelector('[data-h=close]').value });
      for (const x of s.querySelectorAll('select[data-h]')) x.onchange = () => writeLieu(lid, n => { n.hours = hs(); });
      s.querySelector('button[data-h=rev]').onclick = () => writeLieu(lid, n => { n.hours = null; });
    }
    for (const b of B.querySelectorAll('[data-new]')) b.onclick = () => showFiche(b.dataset.new);
    bindNl();
  }
  async function act(lid, id, a) {
    const L = lieuOf(lid), e = liste(L).find(x => x.id === id) || {};
    if (a === 'edit') return T.open(lid + '/' + id);
    if (a === 'imp') return showImp(lid + '/' + id);
    if (a === 'up' || a === 'down') return writeReg(lid, A => { const i = A.findIndex(x => x.id === id), j = i + (a === 'up' ? -1 : 1); if (i < 0 || j < 0 || j >= A.length) return; [A[i], A[j]] = [A[j], A[i]]; });
    if (a === 'add') { const f = L.els.find(x => x.id === id); return writeReg(lid, A => { A.push(Object.assign({ id, nom: f.relNom || f.title || id }, f.rel ? { rel: f.rel } : {})); }); }
    if (a === 'osm') { // nom affiché = name de la relation OSM type=site (décision du propriétaire 04/12), relu à la demande
      const rel = e.rel || (L.els.find(x => x.id === id) || {}).rel;
      try { const r = (await getJson(J.api, '/api/0.6/relation/' + rel + '.json')).elements[0], n = r && r.tags && r.tags.name; if (!n) throw new Error('relation r' + rel + ' sans name');
        return writeReg(lid, A => { const x = A.find(q => q.id === id); x.nom = n; x.rel = rel; }); } catch (er) { msg[lid] = '<span class="err">Lecture OSM impossible : ' + esc(er.message) + '</span>'; return render(); } }
    if (a === 'del') {
      if (!await T.ask('Retirer « ' + e.nom + ' » du jeu ?', `L'attraction <code>${esc(id)}</code> disparaît du menu du jeu (registre du catalogue <code>${CAT}</code>). <b>Aucun fichier n'est supprimé</b> : elle reste « hors du jeu » ici, et « Remettre dans le jeu » l'y remet. Tant que rien n'est commité : <code>git restore ${CAT}</code>.`, 'Retirer du jeu')) return;
      return writeReg(lid, A => { const i = A.findIndex(x => x.id === id); if (i >= 0) A.splice(i, 1); });
    }
    if (a === 'rm') {
      const f = L.els.find(x => x.id === id), fl = [f.js && 'lieux/' + lid + '/' + id + '.js', f.data && 'lieux/' + lid + '/' + id + '.data.js', f.game && 'lieux/' + lid + '/' + id + '.game.js'].concat(f.specs || []).filter(Boolean);
      if (!await T.ask('Supprimer les fichiers de « ' + id + ' » ?', `Seconde confirmation, distincte du retrait du jeu : les fichiers suivants sont <b>effacés du disque</b> :<br><code>${fl.map(esc).join('<br>')}</code><br>Fichiers déjà commités : <code>git restore ${fl.map(esc).join(' ')}</code> les rend tant que la suppression n'est pas commitée. Fichiers jamais commités : perdus.`, 'Supprimer les fichiers')) return;
      const r = await post('/api/element/' + lid + '/' + id + '/supprimer', { confirme: id });
      msg[lid] = r.deleted ? 'Supprimés : <code>' + r.deleted.map(esc).join(', ') + '</code>. Pour revenir (fichiers commités) : <code>git restore ' + r.deleted.map(esc).join(' ') + '</code>.' : '<span class="err">' + esc(r.error) + '</span>';
      return show();
    }
  }

  // ── réimport depuis OSM d'une attraction (docs/ref/import-osm.md) : catégories, aperçu des écarts, écriture de <el>.data.js sur « Écrire » ; puis le jeu est chargé en cadre caché (vérification) ──
  let imp = null, site = '';
  const impCats = () => [...$('iCats').querySelectorAll('input:checked')].map(c => c.value);
  async function showImp(id) {
    site = id; $('iSite').textContent = id; $('modalImp').classList.add('on'); $('iWrite').disabled = true; $('iList').innerHTML = ''; $('iCats').innerHTML = ''; imp = null;
    const r = await api('/api/import/' + id + '/plan');
    if (r.error) { $('iMsg').innerHTML = '<span class="err">' + esc(r.error) + '</span>'; $('iGet').disabled = true; return; }
    imp = Object.assign({ token: null }, r);
    $('iCats').innerHTML = '<b>Catégories à reprendre d\'OSM</b> (les autres restent telles quelles dans le fichier)' + r.cats.map(([c, l]) => `<label><input type="checkbox" value="${c}" checked> ${esc(l)}</label>`).join('');
    for (const c of $('iCats').querySelectorAll('input')) c.onchange = () => { if (imp && imp.token) preview(); };
    $('iMsg').innerHTML = `Serveur OSM : <code>${esc(r.api)}</code> ; zone de la fiche d'import : ${r.plan.urls.length} tuile(s). Le navigateur télécharge, l'éditeur montre les écarts avec <code>${esc(r.file)}</code> ; rien n'est écrit avant « Écrire ».`;
    $('iGet').disabled = false;
  }
  const getJson = async (base, u) => { const x = await fetch(base + u, { cache: 'no-store' }); if (!x.ok) throw new Error(u + ' : ' + x.status); return x.json(); };
  async function download() {
    if (!imp) return; $('iGet').disabled = true; $('iWrite').disabled = true;
    try {
      const parts = []; let k = 0;
      for (const u of imp.plan.urls) { $('iMsg').textContent = 'Téléchargement de la zone ' + (++k) + '/' + imp.plan.urls.length + '…'; parts.push(await getJson(imp.api, u)); }
      const ex = ImportOSM.needed(ImportOSM.mergeElements(parts), imp.spec); k = 0;
      for (const u of ex) { $('iMsg').textContent = 'Objets complets ' + (++k) + '/' + ex.length + '…'; try { parts.push(await getJson(imp.api, u)); } catch (e) { } } // objet supprimé (404, 410) : signalé ensuite par l'import
      $('iMsg').textContent = 'Calcul de l\'aperçu…';
      await preview(ImportOSM.mergeElements(parts));
    } catch (e) { $('iMsg').innerHTML = '<span class="err">Téléchargement impossible : ' + esc(e.message) + '</span>'; }
    $('iGet').disabled = false;
  }
  const impCounts = (a, b) => Object.keys(b).filter(k => b[k] || (a && a[k])).map(k => k + ' ' + (a && a[k] != null ? (a[k] === b[k] ? b[k] : a[k] + ' → ' + b[k]) : b[k])).join(', ');
  const impList = sm => Object.values(sm).filter(s => s.changes.length).map(s => `<details><summary>${esc(s.label)} : ${s.changes.length} écart(s)</summary><div>${s.changes.map(c => `<div class="${c[0] === '+' ? 'a' : c[0] === '-' ? 'r' : 'c'}">${esc(c)}</div>`).join('')}</div></details>`).join('');
  async function preview(els) {
    $('iWrite').disabled = true;
    const r = await post('/api/import/' + site + '/preview', els ? { elements: els, cats: impCats() } : { token: imp.token, cats: impCats() });
    ED().importView = r;
    if (r.error) { $('iMsg').innerHTML = '<span class="err">' + esc(r.error) + '</span>' + (r.warnings ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : ''); return; }
    imp.token = r.token;
    $('iMsg').innerHTML = (r.same ? 'Aucun écart avec <code>' + esc(r.file) + '</code> pour les catégories cochées.' : 'Écarts avec <code>' + esc(r.file) + '</code> pour les catégories cochées (+ ajouté, - retiré, ~ modifié). Rien n\'est écrit avant « Écrire ».')
      + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '') + '<br>Objets : ' + esc(impCounts(r.before, r.counts));
    $('iList').innerHTML = impList(r.summary);
    $('iWrite').disabled = r.same;
  }
  // le jeu de l'attraction chargé dans un cadre caché : se charge-t-il avec le fichier écrit ?
  function checkJeu(id) { return new Promise(ok => { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:-3000px;top:0;width:800px;height:600px;border:0'; f.title = 'vérification';
    let t0 = 0; const w = () => { let r = null; try { r = f.contentWindow.eval("typeof cam==='object'&&typeof OSM==='object'&&typeof render==='function'?{cps:OSM.cps.length,feats:OSM.feats.length}:null"); } catch (e) { }
      if (r || Date.now() - t0 > 30000) { f.remove(); ok(r); } else setTimeout(w, 200); };
    f.onload = () => { if (f.src === 'about:blank') return; t0 = Date.now(); setTimeout(w, 100); }; f.src = T.jeuUrl(id); document.body.appendChild(f); }); }
  async function writeImp() {
    $('iWrite').disabled = true;
    const r = await post('/api/import/' + site + '/write', { token: imp.token, cats: impCats() });
    ED().importWritten = r;
    if (!r.written) { $('iMsg').innerHTML = '<span class="err">' + esc(r.error || 'rien à écrire') + '</span>'; return; }
    $('iMsg').innerHTML = 'Écrit : <code>' + esc(r.written) + '</code>. Rien n\'est envoyé à Git : relire, puis committer soi-même. Vérification : chargement du jeu…'; $('iList').innerHTML = '';
    ED().importCheck = null; const c = await checkJeu(site); ED().importCheck = c ? Object.assign({ ok: true }, c) : { ok: false };
    $('iMsg').innerHTML += c ? ` <span class="ok">le jeu se charge (${c.cps} points de voie, ${c.feats} objets du décor).</span>` + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '') : ' <span class="err">le jeu ne s\'est pas chargé avec ces données.</span>';
  }
  $('iClose').onclick = () => $('modalImp').classList.remove('on'); $('iGet').onclick = download; $('iWrite').onclick = writeImp;

  // ── désigner un objet OSM sans la carte : identifiant, adresse openstreetmap.org collée (objet ou #map=z/lat/lon), ou recherche par nom (Nominatim, depuis le navigateur) ──
  function osmRef(t) { t = String(t || '').trim(); let m;
    if ((m = /^\d{1,12}$/.exec(t))) return { type: 'relation', id: +t };
    if ((m = /(relation|way|node)[/=](\d{1,12})/.exec(t))) return { type: m[1], id: +m[2] };
    if ((m = /map=\d{1,2}\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/.exec(t))) return { pt: [+m[1], +m[2]] };
    return t.length >= 3 ? { q: t } : null; }
  const bboxOf = els => { const n = els.filter(e => e.type === 'node' && isFinite(e.lat)); if (!n.length) return null; const lo = n.map(e => e.lon), la = n.map(e => e.lat); return [Math.min(...lo), Math.min(...la), Math.max(...lo), Math.max(...la)]; };
  const around = ([lat, lon], d) => [lon - d, lat - d, lon + d, lat + d].map(v => Math.round(v * 1e7) / 1e7);
  async function nominatim(q) { const r = await getJson(J.nominatim, '/search?format=json&limit=8&q=' + encodeURIComponent(q)); return r.filter(x => /^(node|way|relation)$/.test(x.osm_type)).map(x => ({ type: x.osm_type, id: +x.osm_id, name: x.display_name })); }

  // ── nouvelle attraction depuis la relation OSM type=site (osmrides#54) : relation désignée (identifiant, adresse, nom, point), téléchargée, emprise déduite de la relation (plan de la
  //    fiche déduite : zone /map en tuiles de 0,01 degré), origine = centre du circuit ; questions en choix ; aperçu ; écrit lieux/<lieu>/<el>.fiche.json et lieux/<lieu>/<el>.data.js sur demande ──
  let fi = null; // { lid, rel, els, token, ans, spec }
  const fOpt = (v, l) => `<option value="${v}">${esc(l)}</option>`;
  function showFiche(lid) {
    fi = { lid, rel: null, els: null, token: null, ans: {} }; $('fSite').textContent = lid; $('modalFiche').classList.add('on'); for (const k of ['fWrite', 'fGet']) $(k).disabled = true;
    $('fList').innerHTML = ''; $('fRels').innerHTML = ''; $('fQ').hidden = true; $('fConf').checked = false; $('fId').value = ''; $('fNew').value = ''; $('fNear').value = '';
    $('fMsg').innerHTML = `Serveur OSM : <code>${esc(J.api)}</code>. Désigner la relation <code>type=site</code> de l'attraction : son identifiant, une adresse openstreetmap.org collée (relation, tronçon de voie ou point <code>#map=…</code>), ou une recherche par nom ; l'attraction n'a pas besoin d'être sur une carte affichée. Puis « Télécharger et déduire » ; rien n'est écrit avant « Enregistrer ».`;
  }
  async function findRels() { // recherche : nom (Nominatim), objet (relations qui le contiennent), point (relations type=site d'une petite zone autour)
    const ref = osmRef($('fNear').value); if (!ref) return; $('fRels').innerHTML = ''; $('fMsg').textContent = 'Recherche…';
    try {
      let L = [];
      const parents = async o => o.type === 'relation' ? [o.id] : (await getJson(J.api, '/api/0.6/' + o.type + '/' + o.id + '/relations.json')).elements.filter(r => r.tags && r.tags.type === 'site').map(r => r.id);
      if (ref.pt) L = ImportOSM.siteRelations(await getJson(J.api, '/api/0.6/map.json?bbox=' + around(ref.pt, .002).join(',')));
      else { const objs = ref.q ? await nominatim(ref.q) : [ref], seen = new Set();
        for (const o of objs.slice(0, 5)) for (const id of await parents(o)) if (!seen.has(id)) { seen.add(id); const r = (await getJson(J.api, '/api/0.6/relation/' + id + '.json')).elements[0]; if (r && r.tags && r.tags.type === 'site') L.push({ id, name: r.tags.name, coaster: true }); } }
      $('fRels').innerHTML = L.length ? L.map(r => `<label><input type="radio" name="fRel" value="${esc(r.id)}"> r${esc(r.id)} « ${esc(r.name || '?')} »${r.coaster ? '' : ' (aucun tronçon de montagnes russes dans la zone)'}</label>`).join('') : '<span class="warn">Aucune relation type=site trouvée : donner l\'identifiant de la relation.</span>';
      for (const i of $('fRels').querySelectorAll('input')) i.onchange = () => { $('fId').value = i.value; $('fGet').disabled = false; };
      $('fMsg').textContent = L.length + ' relation(s) type=site trouvée(s).';
    } catch (e) { $('fMsg').innerHTML = '<span class="err">Recherche impossible (' + esc(e.message) + ') : donner l\'identifiant de la relation ou coller son adresse OSM.</span>'; }
  }
  async function getFiche() {
    const ref = osmRef($('fId').value), rel = ref && ref.type === 'relation' ? ref.id : null; if (!rel) { $('fMsg').innerHTML = '<span class="err">Identifiant de relation attendu.</span>'; return; }
    $('fGet').disabled = true; $('fWrite').disabled = true; $('fList').innerHTML = '';
    try {
      $('fMsg').textContent = 'Téléchargement de la relation r' + rel + '…'; const parts = [await getJson(J.api, '/api/0.6/relation/' + rel + '/full.json')];
      const D0 = ImportOSM.deduceSpec(ImportOSM.mergeElements(parts), { rel }), pl = ImportOSM.plan(D0.spec); let k = 0; // emprise déduite de la relation (bbox + marge de la fiche)
      for (const u of pl.urls) { $('fMsg').textContent = 'Téléchargement de la zone ' + (++k) + '/' + pl.urls.length + '…'; parts.push(await getJson(J.api, u)); }
      Object.assign(fi, { rel, els: ImportOSM.mergeElements(parts), token: null, ans: {} });
      const rt = (parts[0].elements.find(e => e.type === 'relation' && e.id === rel) || {}).tags || {};
      if (!$('fNew').value) $('fNew').value = slug(rt.name) || 'r' + rel; // identifiant proposé d'après le nom OSM de la relation
      $('fOrig').innerHTML = fOpt('auto', 'Centre du circuit (proposé)');
      $('fProf').innerHTML = fOpt('osm', D0.spec.profile && D0.spec.profile.length > 1 ? 'Profil lu dans OSM (« ele » des nœuds, proposé)' : 'Plat, niveau 0 (proposé)'); $('fConf').checked = false; $('fQ').hidden = false;
      await ficheView();
    } catch (e) { $('fMsg').innerHTML = '<span class="err">' + esc(e.message) + '</span>'; }
    $('fGet').disabled = false;
  }
  async function ficheView() {
    $('fWrite').disabled = true; const el = $('fNew').value;
    if (!S.EL_ID.test(el) || S.EL_RES.includes(el)) { $('fMsg').innerHTML = '<span class="err">Identifiant de l\'attraction : a-z, 0-9, - (ni ' + S.EL_RES.join(', ') + ').</span>'; return; }
    let D; try { D = ImportOSM.deduceSpec(fi.els, { rel: fi.rel }); } catch (e) { $('fMsg').innerHTML = '<span class="err">' + esc(e.message) + '</span>'; return; }
    const Qs = D.questions || []; let sp = D.spec; for (const q of Qs) { const n = fi.ans[q.id] || 0; if (n > 0) sp = ImportOSM.withAnswers(sp, q.choices[n].answers); }
    $('fQs').innerHTML = Qs.map(q => `<div class="fld"><span>${esc(q.text)}</span><select data-q="${esc(q.id)}">${q.choices.map((c, i) => `<option value="${i}"${(fi.ans[q.id] || 0) === i ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></div>`).join('');
    for (const x of $('fQs').querySelectorAll('select')) x.onchange = () => { fi.ans[x.dataset.q] = +x.value; $('fConf').checked = false; ficheView(); };
    sp = Object.assign({}, sp, { site_rel: +D.site.id }, D.site.name ? { site_name: D.site.name } : {}); // relation et son name OSM : nom affiché au menu une fois l'attraction au registre
    fi.spec = sp; fi.site = fi.lid + '/' + el;
    const r = await post('/api/import/' + fi.site + '/fiche-apercu?nouveau=1', { elements: fi.els, spec: sp }); ED().ficheView = { spec: sp, notes: D.notes, todo: D.todo, view: r };
    if (r.error) { $('fMsg').innerHTML = '<span class="err">' + esc(r.error) + (/déjà pris/.test(r.error) ? ' : choisir un autre identifiant' : '') + '</span>' + (r.warnings ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : ''); return; }
    fi.token = r.token;
    $('fMsg').innerHTML = D.notes.map(esc).join('<br>') + '<br><span class="warn">' + D.todo.concat(D.warnings || []).map(esc).join('<br>') + '</span><br>Données de l\'attraction <code>' + esc(r.file) + '</code> (+ ajouté) : voir ci-dessous.' + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '');
    $('fList').innerHTML = impList(r.summary); canWrite();
  }
  const canWrite = () => { $('fWrite').disabled = !(fi && fi.token && $('fConf').checked); };
  async function writeFiche() {
    $('fWrite').disabled = true; const r = await post('/api/import/' + fi.site + '/fiche-ecrire?nouveau=1', { token: fi.token }); ED().ficheWritten = r;
    $('fMsg').innerHTML = r.written ? 'Écrits : <code>' + esc(r.written) + '</code>' + (r.data ? ' et <code>' + esc(r.data) + '</code>' : '') + '. L\'attraction est « en préparation » dans l\'écran « Jeu » : il lui manque sa configuration <code>' + esc(fi.site.split('/')[2]) + '.js</code> (écrite à la main aujourd\'hui) avant d\'être ajoutée au menu du jeu. Rien n\'est envoyé à Git.' : '<span class="err">' + esc(r.error || 'rien à écrire') + '</span>';
    show();
  }
  $('fClose').onclick = () => $('modalFiche').classList.remove('on'); $('fFind').onclick = findRels; $('fGet').onclick = getFiche; $('fWrite').onclick = writeFiche;
  $('fId').oninput = () => { $('fGet').disabled = !osmRef($('fId').value); };
  $('fNew').onchange = () => { if (fi && fi.els) { $('fConf').checked = false; ficheView(); } };
  $('fOrig').onchange = $('fProf').onchange = () => { $('fConf').checked = false; ficheView(); }; $('fConf').onchange = canWrite;

  // ── nouveau lieu : type, nom, identifiant, emplacement (objet OSM du lieu : identifiant, adresse ou nom ; ou point #map=…) ; le serveur crée lieux/<type>/<lieu>/lieu.js (registre vide) ──
  let nl = { msg: '' };
  function nlHTML() {
    return `<p class="note">Ajoute le lieu au catalogue <code>${CAT}</code> (nom, registre d'attractions vide) et crée le dossier <code>lieux/&lt;type&gt;/&lt;lieu&gt;/</code> avec son <code>lieu.js</code> (relation, emprise) ; on y importe ensuite des attractions (« Nouvelle attraction depuis OSM »). Le nom et l'emprise sont lus dans OSM quand le lieu y est (way ou relation, par exemple <code>leisure=theme_park</code>).</p>
      <div class="fld"><span>Type de lieu</span><select id="nlType">${J.types.map(t => fOpt(t[0], t[1])).join('')}</select><span></span></div>
      <div class="row"><label class="note">Lieu dans OSM : identifiant (<code>way/123</code>, <code>relation/456</code>), adresse openstreetmap.org (objet ou <code>#map=…</code>) ou nom <input id="nlRef" type="text" size="34" autocomplete="off"></label><button id="nlFind">Chercher dans OSM</button></div>
      <div id="nlRes"></div>
      <div class="row"><label class="note">Nom du lieu <input id="nlNom" type="text" size="26" maxlength="60" value="${esc(nl.nom || '')}"></label><label class="note">Identifiant (dossier) <input id="nlId" type="text" size="18" maxlength="40" spellcheck="false" value="${esc(nl.id || '')}"></label></div>
      <p class="note">${nl.bbox ? 'Emprise : ' + nl.bbox.join(', ') + (nl.rel ? ' (relation r' + nl.rel + ')' : '') : 'Emprise : aucune (facultative)'}</p>
      <div class="row"><button id="nlGo" class="go">Créer le lieu</button></div><p class="note" id="nlMsg">${nl.msg}</p>`;
  }
  function bindNl() {
    const rd = () => { nl.nom = $('nlNom').value; nl.id = $('nlId').value; };
    $('nlNom').oninput = () => { if (!nl.idTouched) $('nlId').value = slug($('nlNom').value); rd(); }; $('nlId').oninput = () => { nl.idTouched = true; rd(); };
    $('nlFind').onclick = async () => { const ref = osmRef($('nlRef').value); if (!ref) return; nl.msg = 'Recherche…'; $('nlMsg').textContent = nl.msg;
      try {
        if (ref.pt) { Object.assign(nl, { bbox: around(ref.pt, .005), rel: null, msg: 'Emprise autour du point choisi (0,005 degré, ESTIMÉ).' }); return refresh(); }
        const pick = async o => { const els = (await getJson(J.api, '/api/0.6/' + o.type + '/' + o.id + (o.type === 'node' ? '.json' : '/full.json'))).elements, me = els.find(e => e.type === o.type && e.id === o.id) || {}, tg = me.tags || {};
          const bb = o.type === 'node' ? around([me.lat, me.lon], .005) : bboxOf(els);
          Object.assign(nl, { nom: tg.name || nl.nom, id: nl.idTouched ? nl.id : slug(tg.name || nl.nom), bbox: bb && bb.map(v => Math.round(v * 1e7) / 1e7), rel: o.type === 'relation' ? o.id : null, msg: 'Lu dans OSM : ' + o.type + ' ' + o.id + (tg.name ? ' « ' + tg.name + ' »' : '') + '.' }); refresh(); };
        if (!ref.q) return await pick(ref);
        const L = await nominatim(ref.q); nl.msg = L.length ? L.length + ' résultat(s) : choisir.' : 'Aucun résultat : donner l\'identifiant ou coller l\'adresse OSM.'; refresh();
        $('nlRes').innerHTML = L.map((o, i) => `<label class="note" style="display:block"><input type="radio" name="nlR" value="${i}"> ${esc(o.type)} ${o.id} « ${esc(o.name)} »</label>`).join('');
        for (const i of $('nlRes').querySelectorAll('input')) i.onchange = () => pick(L[+i.value]);
      } catch (e) { nl.msg = 'Recherche impossible (' + esc(e.message) + ') : donner l\'identifiant ou coller l\'adresse OSM.'; refresh(); } };
    $('nlGo').onclick = async () => { rd(); const lieu = {}; if (nl.rel) lieu.rel = nl.rel; if (nl.bbox) lieu.bbox = nl.bbox;
      const t = $('nlType').value, r = await post('/api/lieu-nouveau', { type: t, id: nl.id, nom: (nl.nom || '').trim(), lieu }); ED().lieuCree = r;
      if (r.errors) { nl.msg = '<span class="err">Refusé : ' + esc(r.errors.join(' ; ')) + '</span>'; return refresh(); }
      nl = { msg: 'Créé : <code>' + r.written.map(esc).join('</code>, <code>') + '</code>. Importer maintenant ses attractions (« Nouvelle attraction depuis OSM » du lieu). L\'écran de choix du jeu le montre s\'il lit le catalogue (modèle tools/jeu/choix.js). Pour revenir tant que rien n\'est commité : supprimer le dossier <code>lieux/' + esc(r.id) + '/</code> et <code>git restore ' + CAT + '</code>.' };
      show(); };
  }
  function refresh() { const t = $('nlType').value; $('nlBox').innerHTML = nlHTML(); $('nlType').value = t; bindNl(); }

  window.T2ZJeu = { show };
  if (document.body.classList.contains('jeu')) show();
})();
