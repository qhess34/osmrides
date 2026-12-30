'use strict';
/* ══════════ MISE À JOUR À CHAUD DES DONNÉES DE L'ÉDITEUR (GAME, horaires du lieu) ══════════
   applyGame(nouveau, {lieu}) : l'éditeur (editor/ed/) l'appelle après chaque modification au lieu de recharger le jeu. Les clés de GAME (et de GAME.site, une par une) qui ont changé
   depuis le dernier appel (ou le chargement) sont appliquées par la fonction déclarée pour elles, SANS recréer la partie : trains en place, argent, visiteurs, heure, caméra gardés.
   Déclaration : CHAUD ci-dessous (noyau) et extension({chaud:{<clé>: fonction(ancien, nouveau)}}) des couches ; clé de GAME.site = 'site.<clé>' (SITE[clé] est d'abord refusionné :
   SITE_BASE puis GAME.site, comme au chargement) ; la fonction rend vrai si elle a tout appliqué, faux si la modification exige une reconstruction (nouvelle géométrie…).
   Rend {chaud:[clés appliquées], reconstruire:[clés]} ; reconstruire non vide = l'éditeur reconstruit le jeu (rechargement discret du cadre, état de partie repris : sauvegarde.js).
   Clé sans fonction déclarée = reconstruction (jamais d'application partielle silencieuse). */
const CHAUD={
  version:()=>true,
  look:(a,v)=>largeursReglees(a)===largeursReglees(v), // relu à chaque image ; une largeur changée (chemins, escaliers, passerelles : posés au chargement) reconstruit le jeu
  decors:()=>true,controlRooms:()=>true, // relus à chaque image (decor.js look(), decorList(), ctlRooms())
  labels:()=>true, // étiquettes de la carte retirées (propriétaire 15/12) : un ancien GAME.labels est lu et ignoré
  barriers:()=>{reGates();return true;}, // état ouvert / fermé gardé tant que l'état initial ne change pas (reBars)
  boardAreas:()=>typeof reBoard==='function'&&(reBoard(),true),board:()=>typeof reBoard==='function'&&(reBoard(),true),
  queueEntry:()=>reQueueEntry()&&(reFile(),true), // entrée recalculée, file redessinée (decor.js reFile)
  'site.goal':()=>true,'site.text':()=>true,'site.strike':()=>true, // lus à l'usage
  'site.cams':()=>{for(const k of Object.keys(CAMS))if(k!=='vue')delete CAMS[k];Object.assign(CAMS,camsSite());camBoutons();return true;},
  'site.view':(a,v)=>{if(!v)v=SITE.view=vueEmprise(); // limites agrandies : arbres et chemins de sortie calculés au chargement dans les anciennes limites (decor.js, chemins.js) : reconstruction
    const B=VIEW.bounds,N=v.bounds;if(!N||N[0]<B[0]||N[1]>B[1]||N[2]<B[2]||N[3]>B[3])return false;
    for(const k of Object.keys(VIEW))delete VIEW[k];Object.assign(VIEW,vueCorrige(JSON.parse(JSON.stringify(v))));SITE.view=VIEW;CAMS.vue.x=VIEW.x;CAMS.vue.z=VIEW.z;
    if(cam.follow<0&&!cam.g){cam.x=Math.max(VIEW.bounds[0],Math.min(VIEW.bounds[1],cam.x));cam.z=Math.max(VIEW.bounds[2],Math.min(VIEW.bounds[3],cam.z));} // limites réduites : la carte est bridée aussitôt
    return true;},
};
const largeursReglees=L=>{const W=L&&L.ways||{};return JSON.stringify(Object.keys(W).sort().filter(i=>W[i]&&W[i].w).map(i=>[i,W[i].w,!!W[i].est]));};
let GM_VU=JSON.stringify(GM); // GAME tel qu'appliqué au jeu (chargement, puis chaque applyGame réussi)
function applyGame(nouveau,o){
  FIGE_GEN++; // couches figées du décor (decor.js figee) redessinées à la prochaine image
  o=o||{};const av=JSON.parse(GM_VU),ap=JSON.parse(JSON.stringify(nouveau&&typeof nouveau==='object'?nouveau:{})),chaud=[],reco=[];
  if(o.lieu){[T_OPEN,T_CLOSE]=horaires(o.lieu);if(!(G.time>=T_OPEN&&G.time<T_CLOSE))G.time=T_OPEN;chaud.push('lieu.hours'); // horaires du lieu (lieu.js) : horloge ramenée dans la plage
    LIEU_D=o.lieu;for(const c of ['goal','jobsites']){fusionCle(c);chaud.push('lieu.'+c);}} // objectif commun et postes du lieu (couche du lieu, base.js coucheLieu) : relus à l'usage
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),cles=[];
  for(const k of new Set(Object.keys(av).concat(Object.keys(ap))))if(k!=='site'&&!same(av[k],ap[k]))cles.push(k);
  const sa=av.site||{},sn=ap.site||{};for(const k of new Set(Object.keys(sa).concat(Object.keys(sn))))if(!same(sa[k],sn[k])&&SURCHARGES.has(k))cles.push('site.'+k); // hors liste blanche : ignorée, comme au chargement
  const fn=k=>{if(CHAUD[k])return CHAUD[k];for(const e of EXTENSIONS)if(e.chaud&&typeof e.chaud[k]==='function')return e.chaud[k];return null;};
  for(const k of cles)if(!fn(k))reco.push(k);
  if(reco.length)return {chaud,reconstruire:reco}; // rien n'est appliqué : le jeu sera reconstruit avec ces données
  if(nouveau!==GM){for(const k of Object.keys(GM))delete GM[k];Object.assign(GM,ap);} // GM : même objet (lu partout), contenu remplacé
  for(const k of cles){let a,v;
    if(k.startsWith('site.')){const c=k.slice(5);a=SITE[c]===undefined?undefined:JSON.parse(JSON.stringify(SITE[c]));v=fusionCle(c);}else{a=av[k];v=ap[k];}
    let r=false;try{r=fn(k)(a,v)!==false;}catch(e){console.warn('applyGame '+k+' : '+e);r=false;}
    (r?chaud:reco).push(k);}
  if(!reco.length)GM_VU=JSON.stringify(GM);
  if(typeof ui==='function')ui();
  return {chaud,reconstruire:reco};}
// SITE[c] refusionné : origine (SITE_BASE), couche du lieu (base.js coucheLieu), puis GAME.site[c] (objets fusionnés en profondeur, tableaux remplacés), comme fusionSite au chargement ; rend la nouvelle valeur
function fusionCle(c){const cl=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)),obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const mg=(a,b)=>{for(const k of Object.keys(b)){const v=b[k];if(obj(v)&&obj(a[k]))mg(a[k],v);else a[k]=cl(v);}return a;};
  let v=coucheLieu(c,cl(SITE_BASE[c]));if(v===undefined)delete SITE_LIEU[c];else SITE_LIEU[c]=cl(v);const g=GM.site&&GM.site[c];if(g!==undefined)v=obj(g)&&obj(v)?mg(v,g):cl(g);
  if(v===undefined)delete SITE[c];else SITE[c]=v;return v;}
Object.assign(window,{applyGame});
