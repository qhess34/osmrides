'use strict';
/* ══════════ ATTRACTIONS VOISINES (propriétaire 24/12) : les autres attractions du même lieu, déjà créées, dessinées avec leurs vrais graphismes, sans rien de vivant ══════════
   docs/plans/attractions-voisines.md. Une fois la partie chargée, chaque autre attraction du catalogue (LIEUX, lieux/index.js) est lue dans un cadre caché : ses variables globales y restent, sans
   collision. D'abord ses données seules : calage, présence sur la carte ; puis, si elle s'y trouve, sa configuration et ce même moteur sans l'étape « fin ». Son dessin vectoriel est tracé dans le
   contexte de cette page : net à tout zoom, toujours celui de ses fichiers actuels. Ses objets entrent dans la liste triée commune (rang, puis hauteur : decor-image.js).
   - Calage : objets OSM communs aux deux jeux de données (même id, même nombre de points), écart médian ; même projection des deux côtés (écart aux origines des fiches : 5 cm au plus, arrondis).
   - Doublons : ses voies retirées des voies voisines simplifiées (OTH) et des canaux OSM (LY.canal) ; bâtiments, chemins et arbres restent ceux d'ici. Images posées (GAME.decors) : ajoutées, au sol.
   Voisine absente, illisible ou hors de la carte : cadre retiré, rien ne change. Sans LIEUX (banc, page autonome) : aucun effet. */
const VOISINES=[],VOISINES_REFUS=[]; // installées ; écartées, avec la raison (tests, console)
(()=>{
  const src=(document.currentScript||{}).src,MIN_COMMUNS=3,LOIN=1000; // MIN_COMMUNS objets partagés au moins ; LOIN : m entre origines au-delà desquels une voisine n'est pas lue (ESTIMÉS)
  const lieu=typeof LIEUX!=='undefined'&&Array.isArray(LIEUX)&&SITE.type&&LIEUX.find(l=>l.type===SITE.type&&l.id===SITE.lieu);
  VOISINES.fini=true;if(!src||!lieu)return;VOISINES.fini=false; // fini : plus aucune voisine à venir (éditeur : jeu reconstruit montré une fois complet)
  /* Éditeur : une reconstruction du jeu reprend les voisines déjà lues (sinon elles disparaissent puis reviennent une à une, 3 à 4 s). La page de l'éditeur offre GARDE {boite, lues} (editor/ed/rechargement.js) :
     les cadres vivent dans sa page, lues[id] = {O (données), C, jeu, cadre} ou {non : raison du refus}. Jeu seul, page du lieu : pas de GARDE, rien ne change. */
  const GARDE=(()=>{try{return /[?&]editeur=/.test(location.search)&&!/[?&]essai=1/.test(location.search)&&window.top!==window&&window.top.__t2zVoisines||null;}catch(e){return null;}})();
  const base=src.replace(/noyau\/[^/]*$/,''),dir='lieux/'+SITE.type+'/'+SITE.lieu+'/',moi=(/[?&]el=([a-z0-9-]+)/.exec(location.search)||[])[1]||SITE.id;
  const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
  function calage(O){const M=new Map();for(const f of OSM.feats)if(f.id)M.set(f.id+'|'+f.p.length,f.p[0]);
    const dx=[],dz=[];for(const f of O.feats||[]){const q=f.id&&M.get(f.id+'|'+f.p.length);if(q){dx.push(q[0]-f.p[0][0]);dz.push(q[1]-f.p[0][1]);}}
    return dx.length<MIN_COMMUNS?null:[med(dx),med(dz)];}
  // sur la carte : au moins PART des points de sa voie à moins de deux mailles d'un point des données d'ici (objets OSM, voie) ; ailleurs le sol est nu et elle flotterait dans le vide
  const MAILLE=15,PART=1/3; // m ; ESTIMÉS
  let sol=null;
  function surCarte(O,[dx,dz]){const c=v=>Math.floor(v/MAILLE);
    if(!sol){sol=new Set();for(const P of [OSM.cps.map(q=>[q[0],q[2]]),...OSM.feats.map(f=>f.p)])for(const q of P)for(let i=-1;i<2;i++)for(let k=-1;k<2;k++)sol.add((c(q[0])+i)+','+(c(q[1])+k));}
    return O.cps.filter(q=>sol.has(c(q[0]+dx)+','+c(q[2]+dz))).length>=PART*O.cps.length;}
  const proche=id=>{const O=LIEU_D.origines||{},a=O[moi],b=O[id];return !a||!b||Math.hypot((b[0]-a[0])*111320,(b[1]-a[1])*111320*Math.cos(a[0]*Math.PI/180))<LOIN;}; // origines connues : évite de lire les attractions lointaines
  function installe(V,O){const C=V.C,[dx,dz]=V.d,ici=P=>P.map(q=>[q[0]-dx,q[1]-dz]);
    V.regle=()=>C.regle(ctx,{cam:{x:cam.x-dx,z:cam.z-dz,s:cam.s},DPR,roofA});
    V.pose=fn=>{V.regle();ctx.save();ctx.translate(dx,dz);fn();ctx.restore();};
    V.vis=vis=>(a,b,c,d)=>vis(a+dx,b+dx,c+dz,d+dz);
    V.objets=vis=>{V.regle();return C.objets(V.vis(vis)).map(o=>({h:o.h,r:o.r||0,vois:V,o}));};
    V.trace=(o,s)=>V.pose(()=>C.trace(o,s));
    V.decors=(Array.isArray(V.jeu.decors)?V.jeu.decors.filter(decorBon):[]).map(d=>Object.assign({},d,{x:d.x+dx,z:d.z+dz}));
    {const c0=ctx;ctx=document.createElement('canvas').getContext('2d'); // essai complet hors écran : une voisine qui ne se dessine pas n'est pas installée
      try{const oui=()=>true,D={s:cam.s,dt:0,dry:1,vis:oui};for(const e of ['ombres','gare','portillons'])V.pose(()=>C.dessin(e,D));for(const o of V.objets(oui))V.trace(o.o,cam.s);}finally{ctx=c0;}}
    // voies simplifiées et canaux OSM de cette voisine : plus tracés en double
    const T=C.voies(),W=new Set(((O.src||{}).track||[]).map(t=>t[0])),eaux=new Set(OSM.feats.filter(f=>/^waterway/.test(f.k)&&!f.c&&W.has(f.id)).map(f=>f.p));
    const garde=OTH.filter(o=>!W.has(o.id)&&!surVoieTrain(ici(o.P),T)); // même way OSM (looping, vrille : tracé remodelé par l'import), ou voie confondue (garage)
    OTH.splice(0,OTH.length,...garde);
    for(const g of OTHG)g.ps=OTH.filter(o=>o.r===g.r).map(o=>mkPath(o.P));
    LY.canal=LY.canal.filter(p=>!eaux.has(p.pts));for(let i=UPS.length-1;i>=0;i--)if(UPS[i].c==='canal'&&eaux.has(UPS[i].e.pts))UPS.splice(i,1);
    // bâtiments survolés par sa voie : dessinés dessous, sauf s'ils couvrent quelque chose d'ici (gare, abri, chemin couvert, voie)
    const S=new Set(C.survoles()),B=new Set(OSM.feats.filter(f=>S.has(f.id)).map(f=>f.p));
    for(const b of LY.bld)if(B.has(b.pts)&&!b.st&&!b.fade&&!b.cvb&&!b.yd&&fournit('rangMinSous',null,b.pts,true,0)==null)b.un=true;
    trees.splice(0,trees.length,...trees.filter(t=>!C.presVoie(t.x-dx,t.z-dz,t.r+4.5))); // aucun arbre sur sa voie, comme dans son propre jeu (decor-chemins.js nearTrack)
    ROCKS.forEach((r,k)=>rocherVoisine(r,k,C.rocher(ici(r.P)))); // rocher traversé par sa voie : hauteur et rang
    FIGE_GEN++;VOISINES.push(V);partage();}
  /* Couche figée : presque aucun objet des voisines n'est au-dessus d'un objet d'ici. Ceux-là entrent un par un dans la liste triée (VIFS) ; tous les autres (FIXES) sont dessinés une fois, dans
     l'ordre commun, dans une couche posée avant la voie d'ici, donc sous tout ce qui les recouvre. Un objet est vif s'il touche (boîtes, marge d'1 m) un objet d'ici ou un vif placé plus bas que lui. */
  let VIFS=[],FIXES=[];
  function partage(){const bt=(P,m)=>{const b=[1e9,-1e9,1e9,-1e9];for(const q of P){b[0]=Math.min(b[0],q[0]-m);b[1]=Math.max(b[1],q[0]+m);b[2]=Math.min(b[2],q[1]-m);b[3]=Math.max(b[3],q[1]+m);}return b;},
      touche=(a,b)=>a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2],oui=()=>true,L=[],ici=[],pose=(h,r,P)=>{if(P&&P.length)ici.push({h,r,b:bt(P,3)});};
    for(const e of EXTENSIONS)if(e.objets&&e.nom!=='voisines')e.objets(ici,0,oui);
    for(let i=ici.length-1;i>=0;i--){const o=ici[i],q=o.x0!=null?o:o.eau;if(q)ici[i]={h:o.h,r:o.r||0,b:[q.x0,q.x1,q.z0,q.z1]};else ici.splice(i,1);} // tronçons (les véhicules et passerelles les suivent)
    for(const u of UPS)if(u.it)pose(-1e9,u.r,u.e.pts);for(const u of QUP)for(const q of u.P)pose(-1e9,u.r,q[0]);for(const r of ROCKS)pose(r.h,r.rk||0,r.P);
    for(const b of BRIDGES)pose(b.h,b.rk,b.P);for(const o of LY.str)if(strAbove(o))pose(STRUCT_H+o.lv,rangOf(o.lv),o.pts);for(const d of decorList())pose(+d.haut||0,rangOf(d.rang),[[d.x-d.w,d.z-d.w],[d.x+d.w,d.z+d.w]]);
    for(const V of VOISINES)for(const o of V.objets(oui)){const P=V.C.emprise(o.o);o.b=P&&P.length?bt(P.map(q=>[q[0]+V.d[0],q[1]+V.d[1]]),1):null;L.push(o);}
    L.sort(parRang);VIFS=[];FIXES=[];
    for(const o of L){if(o.b&&!ici.some(q=>parRang(q,o)<=0&&touche(q.b,o.b)))FIXES.push(o);else{VIFS.push(o);if(o.b)ici.push({h:o.h,r:o.r,b:o.b});}}}
  // couche figée aussi à l'arrêt : redessinée une fois à la vue exacte (même échelle, décalage entier) dès la deuxième image immobile, puis recopiée sans rééchantillonnage
  const VU={};
  function figeeNette(nom,cle,dessin){const d=figeDirect,f=FIGE[nom],T=figeT,p=VU[nom],immobile=p&&T.every((v,i)=>v===p[i]);VU[nom]=T;
    if(immobile&&f&&(f.k!==T[0]||[T[1]-f.tx,T[2]-f.ty].some(v=>Math.abs(v-Math.round(v))>.02)))f.cle=null;
    figeDirect=false;try{figee(nom,cle,dessin);}finally{figeDirect=d;}}
  function lit(id,suite){
    const lue=GARDE&&GARDE.lues[id];
    if(lue){if(!lue.non)try{installe({id,d:calage(lue.O),C:lue.C,jeu:lue.jeu,cadre:lue.cadre},lue.O);}catch(e){VOISINES_REFUS.push([id,e.message]);}else VOISINES_REFUS.push([id,lue.non]);return suite();}
    const doc=GARDE?GARDE.boite.ownerDocument:document,f=doc.createElement('iframe');f.style.display='none';f.setAttribute('aria-hidden','true');f.tabIndex=-1;let fini=false;
    const fin=non=>{if(fini)return;fini=true;if(non){VOISINES_REFUS.push([id,String(non)]);if(GARDE)GARDE.lues[id]={non:String(non)};f.remove();}setTimeout(suite,0);}; // non : raison du refus
    f.srcdoc='<!DOCTYPE html>'+(GARDE?'<base href="'+document.baseURI.replace(/[?#].*/,'')+'">':'')+'<body>'; // même origine que la page, adresses relatives à la page, y compris sous file://
    f.onload=()=>{const w=f.contentWindow,d=f.contentDocument;
      w.addEventListener('error',e=>{e.preventDefault();if(e.target===w)fin(e.message+' '+(e.filename||'').split('/').pop()+':'+e.lineno);},true); // script illisible : cadre retiré, aucune erreur dans la page
      const charge=(u,ok,ko)=>{const s=d.createElement('script');s.src=u;s.onload=()=>{if(!fini)ok();};s.onerror=ko||(()=>fin('fichier absent : '+u));d.body.appendChild(s);},val=n=>w.eval('typeof '+n+"!=='undefined'?"+n+':null');
      charge(dir+id+'.data.js',()=>{const O=val('OSM'),c=O&&Array.isArray(O.cps)&&O.cps.length&&calage(O);if(!c)return fin('aucun calage : trop peu d\'objets OSM communs');if(!surCarte(O,c))return fin('hors de la carte');
        const moteur=()=>{if(!val('SITE'))return fin('configuration absente');
          d.body.innerHTML=window.T2Z_PAGE; // même page de jeu, jamais affichée (les scripts qu'elle contient ne s'exécutent pas ainsi)
          w.T2Z_VOISINE={tex:[TEXC,TEXDOC]}; // motifs des textures partagés avec la page
          w.addEventListener('t2z-moteur-charge',()=>{try{const V={id,d:c,C:w.VOISINE,jeu:val('GAME')||{},cadre:f};if(!V.C)return fin('moteur incomplet');V.C.fige();installe(V,O);if(GARDE)GARDE.lues[id]={O,C:V.C,jeu:V.jeu,cadre:f};fin();}catch(e){fin(e.message);}});
          charge(base+'moteur.js',()=>{});};
        charge(dir+id+'.js',()=>charge(dir+id+'.game.js',moteur,moteur));});};
    if(GARDE)addEventListener('pagehide',()=>{if(!fini)f.remove();}); // jeu remplacé pendant la lecture : cadre abandonné
    (GARDE?GARDE.boite:document.body).appendChild(f);}
  addEventListener('t2z-moteur-charge',()=>{const L=(lieu.elements||[]).map(e=>e.id).filter(id=>id!==moi&&/^[a-z0-9-]+$/.test(id)&&proche(id)); // l'une après l'autre, la partie déjà jouable
    const suite=()=>{const id=L.shift();if(id)lit(id,suite);else{VOISINES.fini=true;dispatchEvent(new Event('t2z-voisines'));}};if(GARDE&&L.some(id=>GARDE.lues[id]))suite();else setTimeout(suite,300);},{once:true});
  extension({nom:'voisines', // image du noyau (decor-image.js) : ombres (figées pendant un mouvement), sol des gares, objets triés
    dessin(e,D){if(!VOISINES.length)return;
      const tout=(vis,k)=>{for(const V of VOISINES)V.pose(()=>V.C.dessin(k,Object.assign({},D,{vis:V.vis(vis)})));};
      if(e==='ombres'){const st=ctx.strokeStyle,fi=ctx.fillStyle;figeeNette('ombresVoisines',Math.round(D.dry*256)+','+(D.s>2.4)+','+FIGE_GEN,(X0,X1,Z0,Z1)=>{ctx.strokeStyle=st;ctx.fillStyle=fi;tout((a,b,c,d)=>a<X1&&b>X0&&c<Z1&&d>Z0,e);});}
      else if(e==='ombresSurToit'||e==='gare'||e==='portillons')tout(D.vis,e);},
    decorsVoisins:()=>VOISINES.flatMap(V=>V.decors),
    objets(items,dt,vis){if(!VOISINES.length)return;const vu=(o,v)=>!o.b||v(o.b[0],o.b[1],o.b[2],o.b[3]);
      if(FIXES.length)items.push({h:-1e10,r:0,nv:'tous',vois:{trace(_,s){figeeNette('voisines',[s>2,s>2.4,s>3.2,s>4,s>5,s>7,Math.round(roofA*20),FIGE_GEN].join(),(X0,X1,Z0,Z1)=>{
        const v=(a,b,c,d)=>a<X1&&b>X0&&c<Z1&&d>Z0;for(const o of FIXES)if(vu(o,v)&&!nivObjet(o))o.vois.trace(o.o,s);});}}});
      for(const o of VIFS)if(vu(o,vis))items.push(o);},
    voisinesPart:()=>[FIXES.length,VIFS.length]});
})();
