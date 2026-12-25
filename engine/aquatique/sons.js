'use strict';
/* ══════════ SONS DES PARCOURS D'EAU, rendus par le mélangeur engine/noyau/sons.js (docs/ref/sons.md) ══════════
   Eau du canal (au point le plus proche du centre de la vue), lifts et tapis de gare selon leur entraînement, bateaux (clapot, coque contre le bord), descentes et cris.
   La gerbe est lancée par bateaux.js, avec le dessin. Volumes et seuils ESTIMÉS. */
const SON_TAPIS={planches:'planches',roues:'pneus',tapis:'tapis'};
const sonEau=(()=>{const P=[],f=mkF();for(let s=0;s<L;s+=3){const q=secAt(s);if(q&&(q.t==='lift'||q.t==='drop'))continue;frameAt(s,f);P.push([f.p.x,f.p.z]);}return P;})();
const sonMilieu=q=>{const f=frameAt((q.s0+aval(q.s0,q.s1)/2)%L,mkF());return {x:f.p.x,z:f.p.z};},sonLifts=LIFTS.map(sonMilieu),sonGare=STATION?sonMilieu(STATION):null;
const sonDescente=bateaux.map(()=>true); // déjà crié pour la descente en cours (vrai au chargement)
let sonVantaux=null,sonCoque=0; // dernier état entendu des portillons ; heure (clock) du prochain choc de coque
extension({nom:'aquatique',
  sons(){
    const sources=[];let pres=null,m=1e9;
    for(const p of sonEau){const d=(p[0]-cam.x)*(p[0]-cam.x)+(p[1]-cam.z)*(p[1]-cam.z);if(d<m){m=d;pres=p;}}
    if(pres)sources.push({id:'canal',type:'canal',n:.9,x:pres[0],z:pres[1]});
    LIFTS.forEach((q,k)=>{if(liftMarche(q))sources.push({id:'lift'+k,type:SON_TAPIS[q.belt]||'tapis',v:G.vLifts[k],n:.9,...sonLifts[k]});});
    if(sonGare&&SON_TAPIS[typeGare()]&&(EAU.arret?bateaux.some(o=>o.v>.01&&!absent(o)&&dans(o.s,STATION.s0,STATION.s1)):gareMarche()))
      sources.push({id:'gare',type:SON_TAPIS[typeGare()],v:G.vGare,n:.35,...sonGare});
    const nage=[];
    for(const o of bateaux){if(absent(o)||!(o.v>.15)){continue;}
      const s=(o.s-EAU.len/2+L)%L,q=secAt(s),plonge=q&&q.t==='drop';if(q&&(q.t==='lift'||q.t==='station'))continue;
      const {x,z}=frameAt(s,mkF()).p,b={x,z,v:o.v};
      if(plonge||o.wet){sources.push({id:'d'+o.i,type:'torrent',n:clamp(o.v/9,.12,1),x,z});if(plonge&&ROUES.some(r=>s>r[0]&&s<r[1]))sources.push({id:'r'+o.i,type:'acier',v:o.v,n:clamp(o.v/20,.05,.6),x,z});}
      else{nage.push(b);sources.push({id:'b'+o.i,type:'clapot',n:clamp(o.v/2,0,1)*(.45+.25*Math.sin(clock*2.3+o.i*1.7)),x,z});}
      if(plonge&&o.v>3){if(!sonDescente[o.i]){sonDescente[o.i]=true;sfx.scream(o.seats.filter(p=>p&&p.on).length,x,z,.8);}}else if(!plonge)sonDescente[o.i]=false;}
    if(clock>sonCoque){sonCoque=clock+rnd(1.5,6);const b=nage[Math.floor(Math.random()*nage.length)];if(b)sfx.coque(b.x,b.z,b.v/4);}
    if(EAU.arret&&!EAU.envoi&&QUAI){if(sonVantaux!==null&&sonVantaux!==!!G.portes){const p=placeQuai(0);sfx.portillons(p[0],p[2],!!G.portes);}sonVantaux=!!G.portes;}
    return {sources};
  }});
