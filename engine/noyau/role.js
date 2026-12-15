'use strict';
/* ══════════ RÔLE DU JOUEUR ET OBJECTIFS DU LIEU (données et évaluation PURES) ══════════
   docs/ref/lieu-complet.md, étape 6. Chargé par la page du lieu (tools/jeu/lieu.js) ET par l'éditeur (editor/schema.js, editor/jeu.js) : une seule table. Aucune dépendance au moteur, à la
   page ni au stockage : micro-test tools/role-test.js. Aucun texte propre à un parc ni à une attraction : le libellé du rôle dépend du TYPE DE LIEU (LIEU.role du fichier lieu.js du lieu, écrit
   par l'éditeur), pas de l'adresse ni du nom du lieu.
   LIEUX[<type de lieu>] = {libelle, role, actions, objectifs} : libellé du type de lieu (choix de l'éditeur), libellé du rôle du joueur, actions de la page du lieu qui sont les siennes
   (ACTIONS), types d'objectifs proposés. Décision du propriétaire (Q4) : chef de parc = ouvertures, débit, maintenance, sécurité ; chef de station = ouvertures, réglages (vitesses des
   remontées), sécurité, débit, maintenance. Un type de lieu s'ajoute ici sans toucher au reste.
   OBJECTIFS[<type>] = {libelle, sens ('min' : au moins la cible ; 'max' : au plus la cible), bornes: [min, max], pas, defaut, mesure, unite} : cible réglée au curseur dans l'éditeur
   (bornes, pas et défaut ESTIMÉS). Mesures : seulement ce que l'état commun GL tient déjà (arrivees = passagers du jour, abandons du jour, satisfaction, argent) ;
   deux sont DÉRIVÉES (ESTIMÉ) : débit = passagers du jour / heures de jeu écoulées depuis l'ouverture (mesuré à partir d'une heure d'ouverture), sécurité = nombre d'attractions en panne au même instant.
   Évaluation par jour de jeu (plage d'ouverture) : 'min' atteint dès que la mesure atteint la cible (conservé), manqué si la journée se termine avant ; 'max' manqué dès que la mesure dépasse la cible
   (conservé), atteint si la journée se termine sans l'avoir dépassée. Compteurs de jours atteints / manqués gardés d'un jour à l'autre. */
const ROLE = {
  LIEUX: {
    parc: { libelle: 'Parc d\'attractions', role: 'Chef de parc', actions: ['ouvrir', 'debit', 'maintenance', 'securite'], objectifs: ['passagers', 'debit', 'abandons', 'satisfaction', 'securite', 'argent'] },
    station: { libelle: 'Domaine skiable', role: 'Chef de station', actions: ['ouvrir', 'reglages', 'securite', 'debit', 'maintenance'], objectifs: ['securite', 'debit', 'passagers', 'abandons', 'satisfaction'] }
  },
  // actions de la page du lieu (état estimé de chaque attraction qui n'est pas à l'écran) : libellé du groupe, texte sobre
  ACTIONS: { ouvrir: 'Ouverture', debit: 'Débit', maintenance: 'Maintenance', securite: 'Sécurité', reglages: 'Vitesse de la remontée' },
  OBJECTIFS: {
    passagers: { libelle: 'Passagers servis par jour', sens: 'min', bornes: [50, 20000], pas: 50, defaut: 500, mesure: 'passagers', unite: '' },
    debit: { libelle: 'Débit moyen (passagers par heure)', sens: 'min', bornes: [10, 2000], pas: 10, defaut: 60, mesure: 'debit', unite: '/h' },
    abandons: { libelle: 'Visiteurs partis sans monter (au plus, par jour)', sens: 'max', bornes: [0, 2000], pas: 10, defaut: 100, mesure: 'abandons', unite: '' },
    satisfaction: { libelle: 'Satisfaction des visiteurs', sens: 'min', bornes: [10, 100], pas: 5, defaut: 80, mesure: 'satisfaction', unite: ' %' },
    securite: { libelle: 'Attractions en panne en même temps (au plus)', sens: 'max', bornes: [0, 10], pas: 1, defaut: 0, mesure: 'pannes', unite: '' },
    argent: { libelle: 'Argent en caisse', sens: 'min', bornes: [0, 100000], pas: 500, defaut: 5000, mesure: 'argent', unite: ' €' }
  },
  HEURE_DEBIT: 1, // heures de jeu écoulées avant de mesurer le débit moyen (ESTIMÉ)
  // rôle du lieu : {cle, libelle (type de lieu), nom (rôle), actions, objectifs} ou null (lieu sans rôle défini : comportement d'avant l'étape 6)
  role(L) { const k = L && typeof L === 'object' ? L.role : null; return typeof k === 'string' && Object.prototype.hasOwnProperty.call(ROLE.LIEUX, k) ? Object.assign({ cle: k, nom: ROLE.LIEUX[k].role }, ROLE.LIEUX[k]) : null; },
  // objectifs du lieu (pour 'lieu') utilisables : type connu, cible entière dans les bornes, type permis par le rôle s'il y en a un ; liste de {type, valeur, ...définition}
  objectifs(L) { const r = ROLE.role(L), O = L && Array.isArray(L.objectifs) ? L.objectifs : [], vus = {};
    return O.filter(o => o && o.pour === 'lieu' && Object.prototype.hasOwnProperty.call(ROLE.OBJECTIFS, o.type) && !vus[o.type] && (vus[o.type] = 1)
      && Number.isInteger(o.valeur) && o.valeur >= ROLE.OBJECTIFS[o.type].bornes[0] && o.valeur <= ROLE.OBJECTIFS[o.type].bornes[1] && (!r || r.objectifs.includes(o.type)))
      .map(o => Object.assign({ type: o.type, valeur: o.valeur }, ROLE.OBJECTIFS[o.type])); },
  // mesure d'un objectif à partir de m = {passagers, abandons, satisfaction, argent, heures (écoulées depuis l'ouverture), pannes (attractions en panne), bacASable} ; null = pas mesurable maintenant
  mesure(type, m) { const d = ROLE.OBJECTIFS[type]; if (!d || !m) return null;
    if (type === 'debit') return m.heures >= ROLE.HEURE_DEBIT ? m.passagers / m.heures : null;
    if (type === 'argent' && m.bacASable) return null; // pas d'argent en bac à sable
    const v = m[d.mesure]; return typeof v === 'number' && isFinite(v) ? v : null; },
  // état d'un objectif : '' (en cours), 'atteint' ou 'echoue'. precedent = état déjà acquis (conservé) ; fin = la journée se termine
  etat(sens, valeur, cible, precedent, fin) { if (precedent === 'atteint' || precedent === 'echoue') return precedent;
    if (valeur === null || valeur === undefined) return fin ? (sens === 'max' ? 'atteint' : 'echoue') : '';
    if (sens === 'min') return valeur >= cible ? 'atteint' : fin ? 'echoue' : '';
    return valeur > cible ? 'echoue' : fin ? 'atteint' : ''; },
  // progression 0..1 vers la cible (affichage) : 'min' = valeur / cible ; 'max' = part de la marge encore disponible (1 = rien consommé, 0 = au plafond ou au-delà)
  progression(sens, valeur, cible) { const v = typeof valeur === 'number' && isFinite(valeur) ? valeur : 0;
    if (sens === 'min') return cible > 0 ? Math.max(0, Math.min(1, v / cible)) : 1; return cible > 0 ? Math.max(0, Math.min(1, 1 - v / cible)) : v > 0 ? 0 : 1; },
  // état conservé : R = {jour, r: {<type>: {e, ok, ko}}} ; neuf(), puis avancer() à chaque pas de la page (jour = jour de jeu, fin = la journée vient de se terminer)
  neuf: () => ({ jour: 1, r: {} }),
  avancer(R, defs, m, jour, fin) { if (jour !== R.jour) { for (const k in R.r) R.r[k].e = ''; R.jour = jour; } // nouveau jour : états remis à « en cours », compteurs gardés
    for (const d of defs) { const c = R.r[d.type] || (R.r[d.type] = { e: '', ok: 0, ko: 0 }), av = c.e, e = ROLE.etat(d.sens, ROLE.mesure(d.type, m), d.valeur, av, fin);
      if (e !== av) { c.e = e; if (e === 'atteint') c.ok++; else if (e === 'echoue') c.ko++; } }
    return R; },
  // état lu d'une sauvegarde (tolérant) : {jour, r} sinon neuf
  lire(v) { const R = ROLE.neuf(); if (!v || typeof v !== 'object' || Array.isArray(v)) return R; if (Number.isInteger(v.jour) && v.jour >= 1) R.jour = v.jour;
    const r = v.r && typeof v.r === 'object' && !Array.isArray(v.r) ? v.r : {}, n = x => Number.isInteger(x) && x >= 0 && x < 1e6 ? x : 0;
    for (const k in r) if (Object.prototype.hasOwnProperty.call(ROLE.OBJECTIFS, k) && r[k] && typeof r[k] === 'object') R.r[k] = { e: r[k].e === 'atteint' || r[k].e === 'echoue' ? r[k].e : '', ok: n(r[k].ok), ko: n(r[k].ko) };
    return R; }
};
if (typeof module !== 'undefined') module.exports = ROLE;
