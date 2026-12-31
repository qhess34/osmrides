'use strict';
/* ══════════ RÉGIME ESTIMÉ D'UNE ATTRACTION (seul, sans le reste du moteur) ══════════
   docs/ref/lieu-complet.md, étape 3. Chargé par le moteur (noyau, juste après meteo.js) ET par la page du lieu (tools/jeu/lieu.js), qui fait vivre ici toutes les attractions
   qui ne sont pas ouvertes à l'écran. Aucune dépendance au moteur de jeu : ni G, ni SITE, ni dessin, ni journal.
   - arrivees() : le nombre moyen d'arrivants pendant dt, MÊME formule et même ordre de calcul que updateVisitors (noyau/personnes.js, qui l'appelle) : micro-test estime-identite.
   - fiche(SITE, OSM, GAME) : paramètres déduits des données d'une attraction jamais ouverte (ESTIMÉ, voir VMOY et QUAI).
   - neuf(), pas(etat, p, dt, GL, alea) : un pas du régime estimé ; rend les variations pour l'état commun du lieu (argent, satisfaction, bilan), comme le message 'delta' du moteur.
   - reprendre(etat, p, profil) : l'attraction se ferme (plein détail → estimé) : l'état réel envoyé par le moteur (message 'profil') est repris tel quel.
   - versMoteur(etat) : l'attraction s'ouvre (estimé → plein détail) : l'état à imposer au moteur (message 'etat-attraction').
   Durées en secondes de simulation, comme le moteur. p = paramètres (profil mesuré en plein détail, sinon fiche) :
   {capacite (places d'un train), trajet (s : de l'arrivée au quai, file libre), placesQuai (places d'attente du quai, où personne n'abandonne), intervalle (s entre deux départs), tour (s), enLigne (trains en service), prix (€), longFile (m), risques, train, mesure (vrai : profil mesuré)}. */
const ESTIME={
  PAS:.42,        // m entre deux visiteurs de la file (SP de noyau/personnes.js, qui le lit ici)
  HORLOGE:1/60,   // minutes de l'horloge du jeu par seconde de simulation : l'heure avance comme les trains (propriétaire, 22/12 et 23/12 ; avant : 30 fois plus vite)
  SALAIRE:1170,   // ESTIMÉ : € par heure, frais de fonctionnement (personnel, énergie, entretien courant) ; même dépense par tour de train qu'avec l'ancienne horloge (350 € toutes les 18 min)
  PRIX:5,         // € par passager sans profil mesuré : prix des montagnes russes du moteur (PRIX, montagnes-russes/exploitation.js)
  PATIENCE:[220,420],PAT_M:[.5,1,2,4,8,Infinity], // patience tirée à l'arrivée (joinQueue) et multiplicateurs (PAT_M, noyau/partie.js) : mêmes valeurs, micro-test estime-identite
  VMOY:9,         // ESTIMÉ : vitesse moyenne sur le circuit (m/s) = longueur / (tour − temps à quai) mesurés sur deux attractions (10,4 et 8,0 m/s, tools/lieu-ecart.js), pour une attraction jamais ouverte
  QUAI:26,        // ESTIMÉ : temps à quai d'un train (s : débarquement, embarquement, vérification) : moyenne des deux mêmes mesures (31 et 22 s)
  VEAU:1.6,QUAI_EAU:12, // ESTIMÉ : m/s, courant par défaut (EAU.current, aquatique/bateaux.js) ; s, plus court intervalle entre deux bateaux d'un parcours d'eau jamais ouvert
  COURT:p=>12+1.2*p, // ESTIMÉ : s, plus court intervalle entre deux départs d'un train de p places (débit possible) ; 20 s mesurées avec 8 places (3 trains en ligne)
  VACCES:3.2,VFILE:4.5, // m/s : marche d'un arrivant sur l'accès (joinQueue) et avance dans une file libre (updateVisitors) : durée du trajet jusqu'au quai
  attente:e=>e.file+e.fileQ+e.route, // tous ceux qui attendent : en chemin vers le quai, dans la file, aux places d'attente
  impatience:wx=>wx==='storm'?3:wx==='rain'?1.5:1, // l'attente compte triple sous l'orage, une fois et demie sous la pluie (updateVisitors)
  // arrivants attendus pendant dt (nombre moyen) : updateVisitors, noyau/personnes.js ; n = visiteurs déjà dans la file, long = longueur de la file (m)
  arrivees(crowd,time,open,close,wx,sat,n,long,dt){
    // affluence du jour (ESTIMÉ) : plateau atteint en 20 min après l'ouverture, baisse dans la dernière heure ; même moyenne que l'ancienne courbe de la journée (1,1), qu'une partie ne parcourt plus
    const hourF=.6+.5*Math.max(0,Math.min(1,(time-open)/20,(close-time)/60)),wxF=wx==='storm'?.25:wx==='rain'?.6:1;
    return .42*crowd*hourF*wxF*(.5+sat/100)*Math.max(.1,1-n*ESTIME.PAS/long/Math.max(1,crowd*crowd))*dt;},
  // paramètres d'une attraction jamais ouverte, lus dans ses données (SITE, OSM, GAME facultatifs) : ESTIMÉ
  fiche(S,O,GM){if(!S||!S.car&&!S.water)return null;const g=GM&&GM.site||{},e=S.water?Object.assign({},S.water,g.water):null,b=e&&Object.assign({seats:e.boat&&e.boat.shape==='bouee'?9:4},S.water.boat,g.water&&g.water.boat), // parcours d'eau : bateaux au lieu de trains
      car=e?{n:1,seats:b.seats}:Object.assign({},S.car,g.car),nt=e?Math.max(1,e.boats||6):Math.max(1,(g.trains||S.trains||[]).length);
    const P=O&&Array.isArray(O.cps)?O.cps:[];let L=0;for(let i=1;i<P.length;i++)L+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2]);
    const plen=Q=>{let l=0;for(let i=1;i<(Q||[]).length;i++)l+=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]);return l;};
    const lf=((S.queue&&S.queue.parts)||[]).reduce((n,p)=>n+(p.pts?plen(p.pts):Math.max(plen(p.loop),plen(p.short))),0);
    const gar=Object.keys(O&&O.paths||{}).some(k=>/^(garage|gar[AB]|gar\d+|gS)$/.test(k)); // voies de garage : le moteur y range tous les trains sauf le premier
    const ap=(S.approach||[]).reduce((a,x)=>[a[0]+(x.w||1)*plen(x.pts),a[1]+(x.w||1)],[0,0]),trajet=(ap[1]?ap[0]/ap[1]:0)/ESTIME.VACCES+lf/ESTIME.VFILE;
    const enLigne=gar?1:nt,tour=S.lap||(L>0?e?L/(e.current||ESTIME.VEAU):L/ESTIME.VMOY+ESTIME.QUAI:150); // 150 s : LAP_DEF du moteur
    return {capacite:(car.n||1)*(car.seats||2),trajet,placesQuai:(car.n||1)*(car.seats||2),trains:nt,enLigne,tour,intervalle:Math.max(e?ESTIME.QUAI_EAU:ESTIME.QUAI,tour/enLigne),prix:ESTIME.PRIX,longFile:lf>1?lf:30,risques:[],train:null,mesure:false};},
  neuf:()=>({ouvert:false,suspendu:false,vitesse:1,pannes:{},barrieres:{},fileOuverte:true,file:0,affluence:1,patience:1,usures:{},trains:[],
    fileQ:0,route:0,resteR:0,reste:0,resteAb:0,resteQ:0,resteF:0,salaire:0,prochain:0,k:0,arrivees:0,passagers:0,abandons:0,refoules:0,departs:0,recettes:0,recettesJour:0,jour:0}),
  // panne qui arrête les départs : panne en cours (pannes), défaut sur un train, usure au seuil d'arrêt (voie hors service)
  bloque(e,p){for(const k in e.pannes)if(e.pannes[k])return true;if(e.trains.some(t=>t.panne))return true;
    for(const r of (p&&p.risques)||[])if(r.bloque&&(e.usures[r.cle]||0)>=r.bloque)return true;return false;},
  tirage(r,u,a){if(!r||!r.p)return false;const x=(u-r.seuil)/r.plage;return a()<(r.loi==='lin'?Math.max(0,x)*r.p:u>r.seuil?x*x*r.p:0);},
  pas(e,p,dt,GL,alea){
    const a=alea||Math.random,B={riders:0,income:0,costs:0,fines:0,quits:0,turned:0,disp:0},d={argent:0,satisfaction:0,bilan:B};
    if(!p||!(p.capacite>0)||!(dt>0))return d;
    const [o,c]=GL.horaires||[600,1140],wx=(GL.wx&&GL.wx.type)||'clear',sb=!!GL.sandbox,sat=x=>{d.satisfaction+=x;};
    if(GL.day!==e.jour){e.jour=GL.day;e.recettesJour=0;}
    // automate : l'orage suspend les départs et ferme l'entrée, la fin de l'orage les rend ; l'horaire ferme l'entrée hors de la plage d'ouverture ;
    // e.ouvert (choix du joueur), pannes, barrières, affluence ne sont jamais changés par l'automate
    e.suspendu=wx==='storm';
    const horaire=GL.time>=o&&GL.time<c,entree=e.ouvert&&!e.suspendu&&horaire&&e.fileOuverte!==false;
    const service=!e.suspendu&&p.enLigne>0&&!ESTIME.bloque(e,p),iv=p.intervalle/(e.vitesse>0?e.vitesse:1),mu=service?p.capacite/iv:0; // vitesse : réglage du joueur (page du lieu, étape 6), 1 = comme mesuré ; une remontée plus rapide dépose plus de monde par seconde
    const imp=ESTIME.impatience(wx),pm=ESTIME.PAT_M[e.patience>=0&&e.patience<=5?e.patience:1],[p0,p1]=ESTIME.PATIENCE;
    // attente d'un arrivant jusqu'aux places d'attente du quai (là, plus personne ne part : la patience ne compte que dans la file), comptée comme dans le moteur (× impatience)
    const W=mu>0?Math.max(0,e.file-(p.placesQuai||0))/mu*imp:Infinity;
    // arrivées : file pleine → refoulé ; patience plus courte que l'attente prévue (part = loi uniforme de la patience) → il attend dans la file (fileQ) le temps de sa patience, puis part
    const N=ESTIME.attente(e);
    if(entree){e.reste+=ESTIME.arrivees(e.affluence,GL.time,o,c,wx,GL.sat,N,p.longFile,dt);
      for(let m=0;e.reste>=1;e.reste--){
        if((N+m)*ESTIME.PAS+1>p.longFile){e.refoules++;B.turned++;sat(-.01);continue;}
        e.arrivees++;m++;e.route++;}}
    // trajet de l'accès et de la file jusqu'au quai (durée p.trajet en moyenne), puis l'arrivant y attend ou finira par partir (part qf)
    {const qf=pm===Infinity?0:Math.max(0,Math.min(1,(W/pm-p0)/(p1-p0)));e.resteR+=p.trajet>0?e.route*dt/p.trajet:e.route;
      for(;e.resteR>=1&&e.route>=1;e.resteR--){e.route--;e.resteAb+=qf;if(e.resteAb>=1){e.resteAb--;e.fileQ++;}else e.file++;}}
    // départs de la file par impatience : ceux qui partiront (fileQ) au bout de leur patience moyenne (entre 220 s et l'attente prévue) ; sans départ de train, tous (patience moyenne)
    if(pm<Infinity){const Tq=(p0+Math.min(p1,W/pm))/2*pm/imp,quitte=x=>{e.abandons++;B.quits++;sat(-.35);};
      if(e.fileQ>0){e.resteQ+=e.fileQ*dt/Tq;for(;e.resteQ>=1&&e.fileQ>=1;e.resteQ--){e.fileQ--;quitte();}}
      if(mu===0&&e.file>0){e.resteF+=e.file*dt*imp/((p0+p1)/2*pm);for(;e.resteF>=1&&e.file>=1;e.resteF--){e.file--;quitte();}}}
    // départs : un train toutes les `intervalle` s, plein ou avec la file entière ; usure et pannes tirées à chaque tour, comme le moteur
    if(service){e.prochain-=dt;
      for(;e.prochain<=0&&!ESTIME.bloque(e,p);e.prochain+=iv){
        const t=e.trains.length?e.trains[e.k++%e.trains.length]:null,n=t&&t.hs?0:Math.min(p.capacite,Math.floor(e.file+e.fileQ)),nq=Math.max(0,n-Math.floor(e.file));
        e.file-=n-nq;e.fileQ-=nq;e.passagers+=n;e.departs++;B.riders+=n;B.disp++;
        let g=W<80?.07:W<180?.04:.015;for(const r of p.risques||[])if(r.satSeuil!=null&&(e.usures[r.cle]||0)>r.satSeuil)g*=r.satFacteur;sat(g*n);
        if(!sb){const r=n*(p.prix||ESTIME.PRIX);B.income+=r;d.argent+=r;e.recettes+=r;e.recettesJour+=r;
          for(const r of p.risques||[]){const u=e.usures[r.cle]=Math.min(100,(e.usures[r.cle]||0)+r.parTour);if(r.panne&&!e.pannes[r.panne]&&ESTIME.tirage(r,u,a))e.pannes[r.panne]=true;}
          const R=p.train;if(t&&R){t.usure=Math.min(100,t.usure+R.parTour);if(n>0&&!t.panne&&ESTIME.tirage(R,t.usure,a)){if(R.panne)t.panne=R.panne;else t.hs=true;} // sans champ panne (bateaux) : hors service, il tourne à vide
          if(t.usure>=R.hs)t.hs=true;}}}}
    // salaires : comme le moteur (SALAIRE par heure, prélevé en continu), seulement pour une attraction ouverte au public (plan §3)
    if(!sb&&e.ouvert){e.salaire+=dt*ESTIME.SALAIRE/3600;if(e.salaire>=1){const n=Math.floor(e.salaire);e.salaire-=n;d.argent-=n;B.costs+=n;}}
    return d;},
  // plein détail → estimé : état réel du moteur repris (message 'profil'), passagers déjà à bord comptés transportés ; rend les variations pour le lieu
  reprendre(e,p,P){const B={riders:0,income:0,costs:0,fines:0,quits:0,turned:0,disp:0},d={argent:0,satisfaction:0,bilan:B};if(!P)return d;
    for(const k of ['ouvert','fileOuverte'])if(typeof P[k]==='boolean')e[k]=P[k];
    for(const k of ['affluence','patience'])if(isFinite(P[k]))e[k]=P[k];
    if(P.barrieres)e.barrieres=Object.assign({},P.barrieres);if(P.pannes)e.pannes=Object.assign({},P.pannes);if(P.usures)e.usures=Object.assign({},P.usures);
    if(Array.isArray(P.trains))e.trains=P.trains.map(t=>({i:t.i,usure:+t.usure||0,hs:!!t.hs,panne:t.panne||''}));
    e.file=Math.max(0,Math.round(P.file||0));e.fileQ=0;e.route=0;e.reste=e.resteAb=e.resteQ=e.resteF=e.resteR=0;
    const n=Math.max(0,Math.round(P.abord||0));if(n){e.passagers+=n;B.riders=n;if(!P.bacASable){const r=n*(P.prix||ESTIME.PRIX);B.income=r;d.argent=r;e.recettes+=r;e.recettesJour+=r;}}
    if(p){for(const k of ['capacite','placesQuai','trajet','enLigne','prix','longFile','risques','train'])if(P[k]!=null)p[k]=P[k];
      if(P.intervalle>0)p.intervalle=P.intervalle;if(P.tour>0&&P.tourMesure)p.tour=P.tour;
      if(!(P.intervalle>0)&&p.tour>0&&p.enLigne>0)p.intervalle=Math.max(ESTIME.QUAI,p.tour/p.enLigne);p.mesure=true;}
    e.prochain=p&&p.intervalle>0?p.intervalle/2:0;return d;},
  // estimé → plein détail : ce que le moteur doit reprendre (message 'etat-attraction')
  versMoteur:e=>({ouvert:e.ouvert,file:Math.max(0,Math.floor(ESTIME.attente(e))),barrieres:Object.assign({},e.barrieres),pannes:Object.assign({},e.pannes),usures:Object.assign({},e.usures),
    trains:e.trains.map(t=>Object.assign({},t)),affluence:e.affluence,patience:e.patience}),
  // état en texte sobre (liste de la page du lieu)
  libelle(e,p){if(!p)return 'Données de l\'attraction non lues';
    const s=ESTIME.bloque(e,p)?'En panne':!e.ouvert?'Fermée':e.suspendu?'Ouverte, départs suspendus (orage)':'Ouverte';
    return s+' · file '+Math.floor(ESTIME.attente(e))+' · affluence '+Math.round(e.affluence*100)+' %';}
};
