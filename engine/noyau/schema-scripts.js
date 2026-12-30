'use strict';
/* Clé GAME.site.scripts (fenêtre « Scripts » de l'éditeur ; format et exécution : engine/noyau/scripts.js, docs/ref/scripts.md) : capteurs de présence et scripts en blocs.
   Liste blanche stricte : ce sont des données, jamais du code. Bornes ESTIMÉES. Zones et rails : ceux du jeu, vérifiés à l'exécution (le bloc attend et l'éditeur dit pourquoi). */
(function (inscrit) {
  inscrit(function (S) {
  const NL = { capteurs: 40, liste: 40, blocs: 60, prof: 4, xz: 5000, y: 300, s: [0.1, 600] };
  S.SCRIPTS = NL;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v), txt = v => typeof v === 'string' && !!v.trim() && v.length <= 40 && !/[\u0000-\u001f<>"\\]/.test(v);
  const ref = v => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9]{0,19}$/.test(v), cles = (o, L, p, E) => { for (const k of Object.keys(o)) if (!L.includes(k)) E.push(p + '.' + k + ' : clé refusée'); };
  S.sitePart({ keys: ['scripts'],
    validate(T, E) {
      if (!('scripts' in T)) return;
      const R = T.scripts; if (!obj(R)) { E.push('site.scripts : objet {capteurs, liste} attendu'); return; }
      cles(R, ['capteurs', 'liste'], 'site.scripts', E);
      const C = R.capteurs === undefined ? [] : R.capteurs, P = R.liste === undefined ? [] : R.liste;
      if (!Array.isArray(C) || C.length > NL.capteurs) { E.push('site.scripts.capteurs : liste de ' + NL.capteurs + ' capteurs au plus'); return; }
      if (!Array.isArray(P) || P.length > NL.liste) { E.push('site.scripts.liste : liste de ' + NL.liste + ' scripts au plus'); return; }
      const ids = new Set(), sid = new Set();
      C.forEach((c, i) => { const p = 'site.scripts.capteurs.' + i; if (!obj(c)) { E.push(p + ' : objet {id, name, x, z, y} attendu'); return; }
        cles(c, ['id', 'name', 'x', 'z', 'y'], p, E); if (!ref(c.id) || ids.has(c.id)) E.push(p + '.id : identifiant unique attendu (c1)'); ids.add(c.id);
        if (!txt(c.name)) E.push(p + '.name : nom de 1 à 40 caractères'); for (const k of ['x', 'z']) if (!S.num(c[k], -NL.xz, NL.xz)) E.push(p + '.' + k + ' : en m, de -' + NL.xz + ' à ' + NL.xz);
        if (!S.num(c.y, -NL.y, NL.y)) E.push(p + '.y : hauteur de la voie en m'); });
      const capt = (c, p) => { if (!ids.has(c)) E.push(p + ' : capteur inconnu'); }, zone = (z, p) => { if (!ref(z)) E.push(p + ' : zone attendue'); };
      const rail = (o, p) => { if (!ref(o.r)) E.push(p + '.r : rail attendu'); if (!txt(o.p)) E.push(p + '.p : nom de position attendu'); };
      const cond = (q, p) => { if (!obj(q)) { E.push(p + ' : condition attendue'); return; }
        if (q.t === 'capteur') { cles(q, ['t', 'c', 'e'], p, E); capt(q.c, p + '.c'); if (!['occupe', 'libre'].includes(q.e)) E.push(p + '.e : occupe ou libre'); }
        else if (q.t === 'zone') { cles(q, ['t', 'z', 'e'], p, E); zone(q.z, p + '.z'); if (!['occupe', 'libre', 'arret'].includes(q.e)) E.push(p + '.e : occupe, libre ou arret'); }
        else if (q.t === 'rail') { cles(q, ['t', 'r', 'p'], p, E); rail(q, p); }
        else if (q.t === 'degage') { cles(q, ['t', 'r'], p, E); if (!ref(q.r)) E.push(p + '.r : aiguillage attendu'); } else E.push(p + '.t : capteur, zone, rail ou degage'); };
      const blocs = (B, p, d, n) => { if (!Array.isArray(B)) { E.push(p + ' : liste de blocs attendue'); return; } if (d > NL.prof) { E.push(p + ' : ' + NL.prof + ' niveaux de « si » au plus'); return; }
        B.forEach((b, i) => { const q = p + '.' + i; if (++n.v > NL.blocs) { if (n.v === NL.blocs + 1) E.push(p + ' : ' + NL.blocs + ' blocs au plus par script'); return; }
          if (!obj(b)) { E.push(q + ' : bloc attendu'); return; }
          if (b.b === 'rail') { cles(b, ['b', 'r', 'p'], q, E); rail(b, q); }
          else if (b.b === 'frein') { cles(b, ['b', 'z', 'e'], q, E); zone(b.z, q + '.z'); if (!['serre', 'lache', 'un'].includes(b.e)) E.push(q + '.e : serre, lache ou un'); }
          else if (b.b === 'repart') { cles(b, ['b', 'z'], q, E); zone(b.z, q + '.z'); }
          else if (b.b === 'lift') { cles(b, ['b', 'l', 'e'], q, E); if (!ref(b.l)) E.push(q + '.l : lift attendu'); if (!['arret', 'marche'].includes(b.e)) E.push(q + '.e : arret ou marche'); }
          else if (b.b === 'moteur') { cles(b, ['b', 'z', 'e', 's'], q, E); zone(b.z, q + '.z'); if (!['av', 'ar', 'stop'].includes(b.e)) E.push(q + '.e : av, ar ou stop'); if (!S.num(b.s, NL.s[0], NL.s[1])) E.push(q + '.s : de ' + NL.s[0] + ' à ' + NL.s[1] + ' s'); }
          else if (b.b === 'attends') { cles(b, ['b', 's'], q, E); if (!S.num(b.s, NL.s[0], NL.s[1])) E.push(q + '.s : de ' + NL.s[0] + ' à ' + NL.s[1] + ' s'); }
          else if (b.b === 'jusqua') { cles(b, ['b', 'si'], q, E); cond(b.si, q + '.si'); }
          else if (b.b === 'si') { cles(b, ['b', 'si', 'alors', 'sinon'], q, E); cond(b.si, q + '.si'); blocs(b.alors, q + '.alors', d + 1, n); blocs(b.sinon, q + '.sinon', d + 1, n); }
          else E.push(q + '.b : bloc inconnu'); }); };
      P.forEach((o, i) => { const p = 'site.scripts.liste.' + i; if (!obj(o)) { E.push(p + ' : objet {id, name, quand, blocs} attendu'); return; }
        cles(o, ['id', 'name', 'off', 'quand', 'blocs'], p, E); if (!ref(o.id) || sid.has(o.id)) E.push(p + '.id : identifiant unique attendu (s1)'); sid.add(o.id);
        if (!txt(o.name)) E.push(p + '.name : nom de 1 à 40 caractères'); if ('off' in o && o.off !== true) E.push(p + '.off : true ou absent');
        const q = o.quand; if (!obj(q)) E.push(p + '.quand : déclencheur attendu');
        else if (q.q === 'arrive' || q.q === 'quitte') { cles(q, ['q', 'c'], p + '.quand', E); capt(q.c, p + '.quand.c'); }
        else if (['entre', 'sort', 'arret'].includes(q.q)) { cles(q, ['q', 'z'], p + '.quand', E); zone(q.z, p + '.quand.z'); }
        else if (q.q === 'depart') cles(q, ['q'], p + '.quand', E); else E.push(p + '.quand.q : arrive, quitte, entre, sort, arret ou depart');
        blocs(o.blocs, p + '.blocs', 0, { v: 0 }); });
    },
    normalize(t, o) { if (!('scripts' in t)) return; const R = JSON.parse(JSON.stringify(t.scripts)), r = {};
      if (R.capteurs && R.capteurs.length) r.capteurs = R.capteurs.map(c => ({ id: c.id, name: c.name, x: S.r2(c.x), z: S.r2(c.z), y: S.r2(c.y) })); if (R.liste && R.liste.length) r.liste = R.liste;
      if (Object.keys(r).length) o.scripts = r; } });
  });
})(typeof module !== 'undefined' && module.exports ? f => { module.exports = f; } : f => f(window.T2ZSchema));
