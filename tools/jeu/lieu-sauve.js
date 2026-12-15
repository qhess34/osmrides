'use strict';
/* MODÈLE pour un dépôt de jeu (à copier avec lieu.html, lieu.js et lieu-carte.js) : écriture et lecture PURES de la sauvegarde de l'état commun du lieu (docs/ref/lieu-complet.md, étape 5).
   Aucun accès à la page ni au stockage : testé par tools/lieu-sauve-test.js. La page (lieu.js) y met son état et lit/écrit le stockage elle-même.
   Clé : t2z.lieu.<type>.<lieu>.<mode> (mode : career | sandbox). Contenu (texte JSON, version de format VERSION = 2 ; la version 1 de l'étape 5, sans `obj`, est toujours lue) :
     {v, time, played, day, speed, money, sat, wx, stats, statsJour, obj (étape 6 : objectifs du lieu {jour, r:{<type>:{e, ok, ko}}}, facultatif), ouverte, el: {<id>: {e: état estimé, p: fiche ou profil mesuré, k: type de voie}}}
   - ecrire(état) : texte ; nombres arrondis à 4 décimales (écrire(lire(texte)) rend le même texte) ; valeurs non finies retirées.
   - lire(texte, o) : état lu, ou null (texte absent, JSON illisible, version inconnue, forme inattendue). Tolérant : tout champ absent ou de mauvais type prend la valeur par défaut donnée par la page
     (o.neufEl(), o.bilan0(), o.wx0() ; o.ids = attractions du lieu d'AUJOURD'HUI : celles de la sauvegarde qui n'y sont plus sont ignorées, les nouvelles gardent leur état neuf ;
     o.horaires = [ouverture, fermeture] en minutes : une heure hors plage revient à l'ouverture ; o.meteo = types de météo connus). Une fiche p inutilisable (sans places ni intervalle) est écartée :
     la page la relira dans les données de l'attraction. */
const SAUVE = (() => {
  const VERSION = 2, LUES = [1, 2],  R4 = v => Math.round(v * 1e4) / 1e4;
  const simple = v => v === null || typeof v === 'boolean' || typeof v === 'string' || (typeof v === 'number' && isFinite(v));
  const plat = v => v && typeof v === 'object' && !Array.isArray(v);
  // copie arrondie : nombres à 4 décimales, non finis, fonctions et indéfinis retirés
  function net(v) {
    if (typeof v === 'number') return isFinite(v) ? R4(v) : null;
    if (Array.isArray(v)) return v.map(x => { const n = net(x); return n === undefined ? null : n; });
    if (plat(v)) { const o = {}; for (const k in v) { const n = typeof v[k] === 'function' ? undefined : net(v[k]); if (n !== undefined && !(typeof v[k] === 'number' && n === null)) o[k] = n; } return o; }
    return typeof v === 'function' || v === undefined ? undefined : v;
  }
  // fusion tolérante : la forme de `def` fait loi ; une valeur lue n'est prise que si elle a le même type
  function fusion(def, v) {
    if (Array.isArray(def)) return Array.isArray(v) && v.every(x => simple(x) || plat(x)) ? net(v) : def;
    if (plat(def)) { const o = {}, w = plat(v) ? v : {};
      if (!Object.keys(def).length) { for (const k in w) if (simple(w[k])) o[k] = w[k]; return o; } // dictionnaire libre (pannes, barrières, usures) : valeurs simples seulement
      for (const k in def) o[k] = k in w ? fusion(def[k], w[k]) : def[k]; return o; }
    return typeof def === typeof v && (typeof v !== 'number' || isFinite(v)) ? v : def;
  }
  const ficheOk = p => plat(p) && p.capacite > 0 && p.intervalle > 0 && p.longFile > 0 && isFinite(p.enLigne) && isFinite(p.trajet) && isFinite(p.placesQuai);
  function ecrire(s) {
    const o = { v: VERSION };
    for (const k of ['time', 'played', 'day', 'speed', 'money', 'sat']) o[k] = s[k];
    for (const k of ['wx', 'stats', 'statsJour']) o[k] = s[k];
    if (plat(s.obj) && Object.keys(s.obj.r || {}).length) o.obj = s.obj; // objectifs du lieu (étape 6) : seulement s'il y en a
    o.ouverte = s.ouverte || ''; o.el = {};
    for (const id in s.el || {}) { const E = s.el[id]; if (!E || !E.e) continue; const x = { e: E.e }; if (E.p) x.p = E.p; if (E.k) x.k = E.k; o.el[id] = x; }
    return JSON.stringify(net(o));
  }
  function lire(texte, o) {
    let d; try { d = JSON.parse(texte); } catch (x) { return null; }
    if (!plat(d) || !LUES.includes(d.v) || !plat(d.el)) return null;
    const [a, b] = o.horaires || [0, 1440], num = (v, def, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? v : def;
    const r = { time: num(d.time, a, a, b - 1e-6), played: num(d.played, 0, 0, 1e9), day: Math.floor(num(d.day, 1, 1, 1e6)), speed: num(d.speed, 1, 1e-6, 10),
      money: num(d.money, NaN, -1e12, 1e12), sat: num(d.sat, 75, 0, 100), wx: fusion(o.wx0(), d.wx), stats: fusion(o.bilan0(), d.stats), statsJour: fusion(o.bilan0(), d.statsJour), el: {} };
    if (!isFinite(r.money)) return null; // pas d'argent lisible : sauvegarde inutilisable
    if (o.meteo && !o.meteo.includes(r.wx.type)) r.wx = o.wx0();
    for (const id of o.ids) { const E = d.el[id]; if (!plat(E) || !plat(E.e)) continue;
      r.el[id] = { e: fusion(o.neufEl(), E.e), p: ficheOk(E.p) ? net(E.p) : null, k: typeof E.k === 'string' && E.k.length < 20 ? E.k : '' }; }
    r.obj = plat(d.obj) ? net(d.obj) : null; // forme vérifiée par la page (ROLE.lire) ; absent dans une sauvegarde de version 1
    r.ouverte = typeof d.ouverte === 'string' && o.ids.includes(d.ouverte) ? d.ouverte : '';
    return r;
  }
  return { VERSION, ecrire, lire, net };
})();
if (typeof module !== 'undefined') module.exports = SAUVE;
