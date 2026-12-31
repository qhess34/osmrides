'use strict';
/* Clés de GAME.site communes à tous les types d'attraction (éditeur ; docs/ARCHITECTURE.md D9, D14, osmrides#53) : objectif de l'attraction (goal), caméras (cams), postes de maintenance (jobsites). Liste blanche stricte avec bornes ESTIMÉES (sûres pour le moteur, pas des mesures) ; clé absente = valeur d'origine de SITE.
   Chargé par editor/schema.js (Node : serveur, tests) ou par editor/ed/ (navigateur) ; S = editor/schema.js. Lecture dans le moteur : engine/noyau/partie.js (goal), carte.js (cams),
   decor.js (jobsites). */
(function (inscrit) {
  inscrit(function (S) {
  const NL = { goal: [10, 20000], cams: 16, camS: [2, 60], xz: 5000, text: 160, label: 40, jobs: 16 };
  const KEYS = ['goal', 'cams', 'text', 'strike', 'jobsites', 'supports']; // supports : false = supports de la voie ou du canal non dessinés
  const txt = (v, n) => typeof v === 'string' && v.trim() && v.length <= n && !/[\u0000-\u001f<>"\\]/.test(v);
  const pt = v => Array.isArray(v) && v.length === 2 && v.every(c => S.num(c, -NL.xz, NL.xz));
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  S.sitePart({ keys: KEYS,
    validate(T, E, W, ctx) {
      if ('goal' in T && !(Number.isInteger(T.goal) && T.goal >= NL.goal[0] && T.goal <= NL.goal[1])) E.push('site.goal : entier de ' + NL.goal[0] + ' à ' + NL.goal[1] + ' passagers par heure');
      if ('supports' in T && typeof T.supports !== 'boolean') E.push('site.supports : oui ou non');
      if ('cams' in T) {
        const C = T.cams;
        if (!obj(C)) E.push('site.cams : objet {<id>:{label, x, z, s}} attendu');
        else {
          const ids = Object.keys(C); if (ids.length > NL.cams) E.push('site.cams : ' + NL.cams + ' caméras au plus');
          for (const id of ids) {
            const p = 'site.cams.' + id, c = C[id];
            if (!/^[a-z][a-z0-9_-]{0,23}$/.test(id) || id === 'vue' || id.startsWith('suivi')) { E.push(p + ' : identifiant de 1 à 24 caractères (a-z, 0-9, - ou _), ni « vue » ni « suivi… »'); continue; }
            if (c === null) continue; // caméra d'origine (SITE.cams) retirée dans l'éditeur
            if (!obj(c)) { E.push(p + ' : objet {label, x, z, s} attendu (ou null : caméra d\'origine retirée)'); continue; }
            for (const f of Object.keys(c)) if (!['label', 'x', 'z', 's'].includes(f)) E.push(p + '.' + f + ' : clé refusée');
            if ('label' in c && !txt(c.label, NL.label)) E.push(p + '.label : texte de 1 à ' + NL.label + ' caractères (sans < > " \\)');
            for (const f of ['x', 'z']) if ('x' in c || 'z' in c) { if (!S.num(c[f], -NL.xz, NL.xz)) E.push(p + '.' + f + ' : en m, de -' + NL.xz + ' à ' + NL.xz); }
            if ('s' in c && !S.num(c.s, NL.camS[0], NL.camS[1])) E.push(p + '.s : échelle (px par m) de ' + NL.camS[0] + ' à ' + NL.camS[1]);
          }
        }
      }
      // text et strike : tolérés en lecture (anciens GAME.site, le moteur lit encore SITE.text / SITE.strike), ignorés ici, plus écrits ni réglables
      if ('jobsites' in T) {
        const J = T.jobsites, ok = Array.isArray(ctx.jobs) ? ctx.jobs : null;
        if (!obj(J)) E.push('site.jobsites : objet {<travail>:[x, z]} attendu');
        else {
          if (Object.keys(J).length > NL.jobs) E.push('site.jobsites : ' + NL.jobs + ' postes au plus');
          for (const id of Object.keys(J)) {
            if (!/^[A-Za-z]{2,24}$/.test(id) || (ok && !ok.includes(id))) E.push('site.jobsites.' + id + ' : travail inconnu' + (ok ? ' (' + ok.join(', ') + ')' : ''));
            else if (!pt(J[id])) E.push('site.jobsites.' + id + ' : [x, z] en m');
          }
        }
      }
    },
    normalize(t, o) {
      if ('goal' in t) o.goal = t.goal;
      if ('supports' in t) o.supports = t.supports;
      if ('cams' in t) { const q = {}; for (const id of Object.keys(t.cams)) { const c = t.cams[id], r = {}; if (c === null) { q[id] = null; continue; } if ('label' in c) r.label = c.label; for (const f of ['x', 'z']) if (f in c) r[f] = S.r2(c[f]); if ('s' in c) r.s = S.r2(c.s); q[id] = r; } o.cams = q; }
      if ('jobsites' in t) { const q = {}; for (const id of Object.keys(t.jobsites).sort()) q[id] = t.jobsites[id].map(S.r2); o.jobsites = q; }
    } });
  // GAME.labels : étiquettes de la carte RETIRÉES le 15/12 (propriétaire) ; un ancien GAME.labels reste validé et gardé tel quel, le moteur l'ignore.
  // Ancien format : {<clé>: {t?, x?, z?, hide?}} ; clé d'une étiquette d'origine (osm:<id>, s<n>, p<n>) : chaque champ absent = valeur d'origine
  // (nom OSM, SITE.labels) ; clé c<n> : étiquette propre au jeu, t, x et z obligatoires. Texte de 1 à 40 caractères, bornes ESTIMÉES (sûres pour le moteur).
  S.section({ cle: 'labels',
    validate(L, E) {
      if (!obj(L)) { E.push('labels : objet {<clé>: {t, x, z, hide}} attendu'); return; }
      const ks = Object.keys(L); if (ks.length > 400) E.push('labels : 400 étiquettes au plus');
      for (const k of ks) {
        const p = 'labels.' + k, q = L[k], base = /^(osm:[wrn][0-9]{1,12}|[sp][0-9]{1,4})$/.test(k), own = /^c[0-9]{1,4}$/.test(k);
        if (!base && !own) { E.push(p + ' : clé refusée (osm:w123, s1, p1 ou c1)'); continue; }
        if (!obj(q)) { E.push(p + ' : objet {t, x, z, hide} attendu'); continue; }
        for (const f of Object.keys(q)) if (!['t', 'x', 'z', 'hide'].includes(f)) E.push(p + '.' + f + ' : clé inconnue');
        if ('t' in q && !txt(q.t, NL.label)) E.push(p + '.t : texte de 1 à ' + NL.label + ' caractères (sans < > " \\)');
        if ('x' in q || 'z' in q) for (const f of ['x', 'z']) if (!S.num(q[f], -NL.xz, NL.xz)) E.push(p + '.' + f + ' : en m, de -' + NL.xz + ' à ' + NL.xz + ' (x et z ensemble)');
        if ('hide' in q && typeof q.hide !== 'boolean') E.push(p + '.hide : booléen');
        if (own && !('t' in q && 'x' in q && 'z' in q)) E.push(p + ' : étiquette propre au jeu, t, x et z obligatoires');
      }
    },
    normalize(L) { const o = {}; for (const k of Object.keys(L).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) { const q = L[k], r = {}; if ('t' in q) r.t = q.t; if ('x' in q) { r.x = S.r2(q.x); r.z = S.r2(q.z); } if ('hide' in q) r.hide = q.hide; o[k] = r; } return o; } });
  S.NL = NL;
  });
})(typeof module !== 'undefined' && module.exports ? f => { module.exports = f; } : f => f(window.T2ZSchema));
