'use strict';
/* ══════════ MÉTÉO (seule, sans le reste du moteur) ══════════
   Extraite telle quelle de updateWeather (noyau/partie.js, moteur 0.20.0) pour servir aussi à la page du lieu (tools/jeu/lieu.js), qui tient une seule météo pour tout le lieu
   (docs/ref/lieu-complet.md, étape 2). Même suite de tirages qu'avant pour un même générateur (micro-test du banc `meteo-identique`). Aucun journal, aucun son, aucun dessin ici :
   pas() rend seulement le changement survenu ('warn' orage en approche, 'rain' averse, 'storm' orage, 'stormEnd' fin d'orage, '' rien), l'appelant en fait ce qu'il veut.
   État w = {type:'clear'|'rain'|'warn'|'storm', t: secondes restantes de l'épisode, next: secondes avant le prochain épisode, over: « orage terminé » affiché encore over secondes}.
   Durées en secondes de simulation (30 s de jeu chacune) ; alea = générateur dans [0, 1[ (Math.random par défaut). */
const METEO={
  neuve(alea){const a=alea||Math.random;return {type:'clear',t:0,next:260+a()*(420-260)};},
  pas(w,dt,alea){const a=alea||Math.random,r=(x,y)=>x+a()*(y-x);let ev='';
    if(w.type==='clear'){w.next-=dt;
      if(w.next<=0){
        if(a()<.5){w.type='warn';w.t=30;ev='warn';}
        else{w.type='rain';w.t=r(100,170);ev='rain';}
      }
    }else{w.t-=dt;
      if(w.t<=0){
        if(w.type==='warn'){w.type='storm';w.t=r(60,90);ev='storm';}
        else{if(w.type==='storm'){w.over=60;ev='stormEnd';}w.type='clear';w.next=r(280,520);}
      }
    }
    if(w.over>0)w.over=w.type==='clear'?w.over-dt:0; // « orage terminé » : indication transitoire du pupitre
    return ev;},
  nom:{clear:'Beau temps',rain:'Pluie',warn:'Orage en approche',storm:'ORAGE'}
};
