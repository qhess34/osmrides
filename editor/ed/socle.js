'use strict';
/* Éditeur OSMrides — couche d'édition au-dessus du VRAI jeu (docs/ARCHITECTURE.md D4) : l'attraction est ouverte dans jeu.html (bac à sable, simulation figée) dans un
   cadre de même origine ; le moteur lit l'objet GAME (GM) que l'éditeur modifie en place, le rendu est donc celui du jeu. Barrières : GAME.barriers (surcharges par clé
   stable, D2) ; salle de contrôle : GAME.controlRooms (0 ou 1 salle, D3) ; zone d'attente du quai d'embarquement : GAME.boardAreas (un polygone, D7) ; profondeur des travées d'attente : GAME.board={depth} (D8). Écriture : seulement par le serveur (editor/server.js), après diff et validation. */
/* Les fichiers de editor/ed/ sont des scripts ordinaires chargés dans cet ordre par editor/index.html : leurs noms de premier niveau sont communs. */
/* Éléments communs : état partagé, petits calculs, serveur, sections enfichables. */
const S = window.T2ZSchema, $ = id => document.getElementById(id), ov = $('ov'), oc = ov.getContext('2d');
let fr = $('fr'); // cadre du jeu affiché (remplacé par une reconstruction, rechargement.js)
let lastEv = null, W = null, E = null, site = '', orig = { exists: false, text: '' }, sel = null, drag = null, ready = false, adding = null,
  snapped = null; // adding : nom du tronçon de la fourche où poser une barrière (clic du pivot)
const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180, R2 = v => Math.round(v * 100) / 100, R1 = v => Math.round(v * 10) / 10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Erreur serveur (HTTP 5xx) ou serveur injoignable : fenêtre modale commune (#modalErr) au lieu d'une exception « Failed to fetch » ; la réponse devient { error }.
const errModal = m => { $('eMsg').textContent = m; $('modalErr').classList.add('on'); window.ED && (window.ED.lastError = m); return { error: m }; };
const api = (u, o) => fetch(u, Object.assign({ cache: 'no-store' }, o)).then(async r => { let j = null; try { j = await r.json(); } catch (e) { }
  return r.status >= 500 ? errModal((j && j.error) || 'Erreur du serveur de l\'éditeur (HTTP ' + r.status + ').') : j; },
  () => errModal('Le serveur de l\'éditeur ne répond plus (arrêté ?). Relancer l\'éditeur (tools/editeur.sh ou docker compose up -d), puis recharger la page.'));
const GM = () => E('GM');
// Sections enfichables (docs/ARCHITECTURE.md D14) : engine/<couche>/editeur.js appelle T2ZEditeur.section({id, titre, avant, box, panel(X), panelLite(X), hit(p, tol, X), hitBas(p, tol, X) (après tout le reste),
// si(X) : section présente ou non pour le jeu ouvert (sinon selon sa couche), mode() vrai : sa poignée passe avant les autres,
// survol(h, X) (clé de la position de rail sous la souris, editeur-positions.js), drag(p, X), draw(P, oc, X), selHTML(X), contexte(X), ed(X)}) ; une poignée renvoyée par hit est {t: id de la section, m}. X : outils de l'éditeur (plus bas).
const SECS = [], secOf = t => SECS.find(d => d.id === t); window.T2ZEditeur = { section: d => SECS.push(Object.assign(d, { couche: window.T2ZCouche })) };
let TOUTES = null; // toutes les sections chargées ; SECS : celles des couches de l'attraction ouverte
function sectionsDe(noms) { if (!TOUTES) return; const act = TOUTES.filter(d => d.si ? d.si(X) : !d.couche || d.couche === 'noyau' || noms.includes(d.couche));
  SECS.length = 0; SECS.push(...act); for (const d of TOUTES) for (const el of [$(d.id), $('bBloc-' + d.id)]) if (el) el.hidden = !act.includes(d);
  $('bAttr').hidden = !act.some(d => d.onglets); } // fenêtre « Attraction » : seulement si une couche y met des onglets
const vctx = () => Object.assign({}, ...SECS.map(d => d.contexte ? d.contexte(X) : {})); // contexte de validation (nombre de trains au plus…)
// jeu.html du dépôt de jeu, avec le moteur de cette version de l'éditeur (moteur=local : engine/ servi par editor/server.js depuis la librairie)
const jeuUrl = id => { const [t, l, e] = id.split('/'); return '/jeu.html?type=' + t + '&lieu=' + l + '&el=' + e + '&moteur=local&mode=sandbox&editeur=' + Date.now(); };
