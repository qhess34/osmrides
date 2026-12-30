'use strict';
/* ══════════ SIMULATION DES SCRIPTS (propriétaire, 29/12 ; docs/ref/scripts.md) : éditeur, trains et bateaux ══════════
   Des véhicules fictifs, avancés à la main sur la voie, font tourner les scripts par le même exécuteur que le jeu (scrPas) : seul ce qu'il lit et commande est remplacé (SCRSIM), et l'état de la partie
   (G.scr, G.zs, G.zl, G.zc) est mis de côté pendant chaque pas. La partie n'est jamais touchée. Simplifié : ni vitesse, ni verrous, ni cantonnement, ni attente avant une descente ; un rail change de position aussitôt (le glissement dessiné est un effet), jamais sous un véhicule ; hors du circuit, il retient le véhicule avant lui.
   Impasse (zone avec repart) : le véhicule y est retenu au bout de la plage ; le bloc « Repartir » le retourne sur place (rail.butoir : abscisse du butoir). plage2 : branche de sortie d'un aiguillage du circuit.
   Chaque zone déclare plage:[début, bout] (abscisses) ; un frein activé retient au bout de sa plage, un lift arrêté retient à son pied et sur sa montée. */
let SIM=null;const SIM_GLISSE=800,SIM_PAS=.25,SIM_V=3,SIM_MAX=4,SIM_LOG=60; // ms : glissement dessiné d'un rail ; m : pas d'avance ; m/s : avance automatique ; véhicules ; lignes gardées (ESTIMÉS)
const simAval=(a,b)=>((b-a)%L+L)%L,simDans=(s,p)=>simAval(p[0],s)<=simAval(p[0],p[1])+.01;
const simSur=(o,p)=>simDans(o.s,p)||simDans((o.s-SIM.long+L)%L,p)||simAval(p[0],o.s)<SIM.long; // véhicule sur la plage p, de l'avant à l'arrière
function simCalc(f){SIM.auto=G.auto;const g={scr:G.scr,zs:G.zs,zl:G.zl,zc:G.zc,zr:G.zr,auto:G.auto,estop:G.estop};Object.assign(G,SIM.g,{auto:true,estop:false});SCRSIM=SIM.lit;
  try{return f();}finally{SIM.g={scr:G.scr,zs:G.zs,zl:G.zl,zc:G.zc,zr:G.zr};Object.assign(G,g);SCRSIM=null;}}
function simPts(p){const f=mkF(),d=simAval(p[0],p[1]),n=Math.max(1,Math.ceil(d/1.5));return Array.from({length:n+1},(_,i)=>{frameAt((p[0]+d*i/n+L)%L,f);return [+f.p.x.toFixed(2),+f.p.z.toFixed(2)];});}
function simOuvre(){const Z=scrTous('zones').filter(z=>z.plage),v=scrTous('vehicules')[0],R=scrTous('rails'),pos=Object.fromEntries(R.map(r=>[r.id,Math.max(0,r.cur())])),st=Z.find(z=>z.id==='St');
  SIM={mv:{},g:{scr:null,zs:{},zl:{},zc:null,zr:{}},t:0,log:[],nom:scrTous('noms')[0]||'Véhicule',long:(scrTous('longueurs')[0])||v&&v.l||4,V:[],vu:null,reel:()=>{const s=SCRSIM,a=G.auto;SCRSIM=null;G.auto=SIM.auto;try{return scrCoupe();}finally{SCRSIM=s;G.auto=a;}},auto:G.auto,pts:Object.fromEntries(Z.map(z=>[z.id,simPts(z.plage)])),Z};
  SIM.lit={vehicules:()=>SIM.V.map(o=>({i:o.i,s:o.s,l:SIM.long})),coupes:()=>[],lifts:(x=>()=>x)(scrTous('lifts')),
    zones:()=>Z.map(z=>({id:z.id,name:z.name,frein:z.frein,repart:z.repart&&(()=>{const r=R.find(q=>q.impasse===z.id);return !r||pos[r.id]===1||r.name+' : '+r.pos[pos[r.id]]+'.';}),moteur:Object.fromEntries(Object.keys(z.moteur||{}).map(k=>[k,()=>''])),libre:()=>true,dedans:()=>SIM.V.filter(o=>simDans(o.s,z.plage)).sort((a,b)=>simAval(a.s,z.plage[1])-simAval(b.s,z.plage[1])).map(o=>({i:o.i,arret:o.fixe>.6}))})),
    rails:()=>R.map(r=>({id:r.id,name:r.name,pos:r.pos,plage:r.plage,passe:r.passe,trace:r.trace,libre:r.libre&&(()=>!SIM.V.some(v=>simSur(v,r.plage)||r.plage2&&simSur(v,r.plage2))),cur:()=>pos[r.id],va:p=>{const o=r.plage&&SIM.V.find(v=>simSur(v,r.plage)||r.plage2&&simSur(v,r.plage2));if(o)return r.name+' occupé par '+o.name+'.';SIM.mv[r.id]={de:pos[r.id],t:performance.now()};pos[r.id]=p;return true;}}))};
  simAjoute(st?st.plage[1]:0);simPas(0);}
const simFerme=()=>{SIM=null;};
function simAjoute(s){if(SIM.V.length>=SIM_MAX)return;if(s==null){const o=SIM.V[SIM.V.length-1];s=(o.s-SIM.long*1.6+L)%L;} // derrière le dernier
  const i=SIM.V.length;SIM.V.push({i,s,name:SIM.nom+' '+(i+1),fixe:9,va:false,tenu:''});}
// ce que commande un script sur une zone : 'serre' (activé, arrêté), 'av', 'ar' ou '' (laisse passer)
const simEtat=z=>{const g=SIM.g,c=(g.zc||{})[z.id];return c!==undefined?c>0?'av':c<0?'ar':'serre':z.frein?g.zs[z.id]?'serre':'':(g.zl||{})[z.id]?'serre':'';};
function simNote(t,k){SIM.log.push({t:Math.round(SIM.t*10)/10,m:t,k});if(SIM.log.length>SIM_LOG)SIM.log.shift();}
function simPas(dt){simCalc(()=>scrPas(dt));SIM.t+=dt;
  for(const id in SIM.g.zr||{}){const z=SIM.Z.find(q=>q.id===id),r=scrTous('rails').find(q=>q.impasse===id),o=z&&r&&SIM.V.find(v=>simDans(v.s,z.plage));delete SIM.g.zr[id];if(o){o.s=(2*r.butoir-o.s+SIM.long)%L;o.fixe=0;simNote(o.name+' repart dans l\'autre sens','vert');}}
  // puis ce qui a changé : une ligne par action
  const n={z:Object.fromEntries(SIM.Z.map(z=>[z.id,simEtat(z)])),r:Object.fromEntries(SIM.lit.rails().map(r=>[r.id,r.cur()])),o:Object.assign({},SIM.g.scr&&SIM.g.scr.occ)},a=SIM.vu;SIM.vu=n;
  for(const c of scrCapteurs())if(n.o[c.id]&&!(a&&a.o[c.id]))simNote('Capteur « '+c.name+' » allumé','capteur');
  for(const z of SIM.Z){const e=n.z[z.id],b=a?a.z[z.id]:'';if(e!==b)simNote(z.name+(z.frein?{serre:' : activé',av:' : fait avancer',ar:' : fait reculer','':' : désactivé'}[e]:e?' : arrêté':' : remis en marche'),e==='serre'?'rouge':'vert');}
  if(a)for(const r of SIM.lit.rails())if(n.r[r.id]!==a.r[r.id])simNote(r.name+' : '+r.pos[r.cur()],'rail');}
// ce qui retient le véhicule o s'il avance de d m : frein activé, lift arrêté, véhicule de devant
function simTient(o,d){for(const z of SIM.Z){if(z.repart&&simAval(o.s,z.plage[1])<=d+.001)return z.name+' (impasse)';if(simEtat(z)!=='serre')continue;const [a,b]=z.plage;if(z.frein?simAval(o.s,b)<=d+.001:z.id==='St'?false:simDans(o.s,z.plage)||simAval(o.s,a)<=d+.001)return z.name;}
  for(const r of SIM.lit.rails())if(r.plage&&r.passe&&!r.passe(r.cur())&&!simSur(o,r.plage)&&simAval(o.s,r.plage[0])<=d+.001)return r.name+' : '+r.pos[r.cur()]+', voie coupée';
  for(const q of SIM.V)if(q!==o&&simAval(o.s,(q.s-SIM.long+L)%L)<=d+.001)return q.name;return '';}
function simAvance(i,m,force){const o=SIM.V[i];if(!o)return;let r=m;if(force)r=Math.max(m,1); // force : « Passer quand même »
  while(r>1e-6){const d=Math.min(SIM_PAS,r),q=simTient(o,d);if(q&&!force){if(q!==o.tenu)simNote(o.name+' retenu : '+q,'tenu');o.tenu=q;return;}o.tenu='';o.fixe=0;o.s=(o.s+d)%L;r-=d;simPas(0);}}
// à reculons ou loin : le véhicule est reposé là, sans déclencher les scripts
function simPose(i,s){const o=SIM.V[i];if(!o)return;if(SIM.V.some(q=>q!==o&&(simAval(s,q.s)<SIM.long||simAval(q.s,s)<SIM.long)))return;o.s=(s%L+L)%L;o.tenu='';o.fixe=0;const S=SIM.g.scr;if(S)simCalc(()=>{const V=scrTous('vehicules');for(const c of scrCompile().C)S.occ[c.id]=scrOcc(c,V);S.ded={};for(const z of scrTous('zones'))S.ded[z.id]=z.dedans().map(v=>v.i);S.arr={};});SIM.vu&&(SIM.vu.o=Object.assign({},S&&S.occ));}
function simVers(i,x,z){const o=SIM.V[i],f=mkF();if(!o)return;let b=0,m=1e9;for(let d=-25;d<=25;d+=.25){frameAt((o.s+d+L)%L,f);const e=Math.hypot(f.p.x-x,f.p.z-z);if(e<m-1e-6){m=e;b=d;}}if(b>0)simAvance(i,b);else if(b<0)simPose(i,o.s+b);} // le long de la voie, 25 m au plus à chaque geste
function simTemps(dt){for(const o of SIM.V){o.fixe+=dt;if(o.va)simAvance(o.i,SIM_V*dt);}simPas(dt);}
// rail dessiné : sa position (il y glisse depuis la précédente), les autres en repère
function simRail(r){const T=p=>r.trace?r.trace(p):[],p=r.cur(),m=SIM.mv[r.id],k=m?Math.min(1,(performance.now()-m.t)/SIM_GLISSE):1;let P=T(p);
  if(k<1){const A=T(m.de);if(A.length===P.length&&A.every((a,i)=>a.length===P[i].length))P=P.map((l,i)=>l.map((q,j)=>[lerp(A[i][j][0],q[0],k),lerp(A[i][j][1],q[1],k)]));}
  return {id:r.id,name:r.name,pos:r.pos[p],passe:!r.passe||r.passe(p),pts:P,autres:r.pos.map((_,i)=>i).filter(i=>i!==p).flatMap(T)};}
function simVue(){const f=mkF();return {nom:SIM.nom,L,t:SIM.t,max:SIM_MAX,log:SIM.log.slice(),occ:Object.assign({},SIM.g.scr&&SIM.g.scr.occ),
  V:SIM.V.map(o=>{const P=[];for(let k=0;k<=6;k++){frameAt((o.s-SIM.long*k/6+L)%L,f);P.push([f.p.x,f.p.z]);}return {i:o.i,name:o.name,s:o.s,va:o.va,tenu:o.tenu,pts:P};}),
  R:SIM.lit.rails().map(simRail),
  Z:SIM.Z.map(z=>({id:z.id,name:z.name,e:simEtat(z),pts:SIM.pts[z.id]}))};}
