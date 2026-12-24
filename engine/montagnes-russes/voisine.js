'use strict';
/* Montagnes russes dessinées comme voisine (noyau/voisine-cadre.js) : aucun train, aucun opérateur, freins relâchés (teinte neutre : aucun état affiché). */
extension({nom:'montagnes-russes',figer(){trains.length=0;OPS.length=0;for(const z of BZ)BZS[z.id]={c:0,a:0,cl:false,dr:false};},
  empriseObjet(o){const P=q=>[q.x,q.z]; // points qui bornent un objet de la liste triée (null : inconnu)
    if(o.x0!=null)return [[o.x0,o.z0],[o.x1,o.z1]];if(o.cw)return o.cw.Q.concat(o.cw.Rn);if(o.tw)return o.tw.poly;
    if(o.tun){const L=[];for(let s=o.tun.a-8;s<=o.tun.b+8;s+=1)L.push(P(TR[((Math.round(s/DS)%N)+N)%N].p));return L;}
    if(o.lip)return BAYS.map(P);}});
