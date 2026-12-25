'use strict';
/* ══════════ SON : mélangeur (docs/ref/sons.md) ══════════
   Son coupé par défaut (bouton Son). Tout est synthétisé : échantillons calculés par MATIERES_SON (sons-matieres.js) et filtres Web Audio. Trois sortes de sons :
   - voix continues (roulement, chaîne, eau, foule, pluie…) : décrites à chaque image par update(dt, o), créées à la demande, éteintes en fondu puis supprimées ;
   - sons brefs (cri, gerbe, verrou, bouton…) : joue(nom, …), une variante au hasard ;
   - freins (brake, brakeOn, brakeOff) : rendu d'origine, conservé à l'identique (propriétaire, 25/12 : « à l'exception des bruits de freins ») ; ils ont leur propre sortie, hors du limiteur.
   Le reste passe par un limiteur (jamais de saturation) et se tait en fondu en pause, fenêtre d'aide ouverte ou page cachée ; le contexte audio est alors suspendu (aucun calcul).
   sfx.N (compteurs) : espion pour les tests (appels même sans contexte audio). Volumes, distances et timbres ESTIMÉS. */
const sfx=(()=>{
  let ac=null,master,noise,verb,muted=true,crantT=0,liftOn=false;
  const N={brakeOn:0,brakeOff:0,resAir:0,resClose:0,liftClick:0,liftStart:0,liftStop:0,cri:0,gerbe:0,portillons:0,depart:0,bouton:0,alarme:0,tonnerre:0,oiseau:0,coque:0,annonce:0};

  /* ── Mise en route ── */
  const PAROLE=window.speechSynthesis&&window.SpeechSynthesisUtterance?window.speechSynthesis:null; // synthèse vocale de l'appareil (absente : carillon seul)
  let sec,envoi,apres; // apres : sortie du limiteur ; sec, envoi : sorties directe et réverbérée de tout ce qui n'est pas un frein
  function init(){ // appelé à chaque premier geste et par toggle : rien n'est créé tant que le son est coupé
    if(muted)return;if(ac){reveille();return;}
    if(PAROLE){PAROLE.getVoices();const u=new SpeechSynthesisUtterance('');u.volume=0;PAROLE.speak(u);} // les téléphones n'autorisent la voix qu'après un essai fait pendant un geste
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    ac=new AC();master=ac.createGain();master.gain.value=.8;master.connect(ac.destination);
    noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    // réverbération courte (bruit à décroissance exponentielle, 0,9 s), envoyée à faible niveau
    verb=ac.createConvolver();{const n=Math.floor(ac.sampleRate*.9),b=ac.createBuffer(2,n,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2);}verb.buffer=b;}
    const vg=ac.createGain();vg.gain.value=.22;verb.connect(vg);vg.connect(master);
    const lim=ac.createDynamicsCompressor();lim.threshold.value=-14;lim.knee.value=8;lim.ratio.value=14;lim.attack.value=.003;lim.release.value=.22;
    sec=ac.createGain();envoi=ac.createGain();sec.gain.value=envoi.gain.value=0;
    apres=ac.createGain();apres.gain.value=.55;sec.connect(lim);lim.connect(apres);apres.connect(master); // le limiteur de Web Audio remonte le niveau de lui-même : ramené ici
    envoi.connect(verb);fabrique();
  }
  const reveille=()=>{if(ac&&ac.state!=='running'&&ac.resume)Promise.resolve(ac.resume()).catch(()=>{});};
  const endors=()=>{if(ac&&ac.state==='running'&&ac.suspend)ac.suspend().catch(()=>{});};

  /* ── Matières : calculées hors du fil du jeu (Worker fait du texte de MATIERES_SON), sinon par tranches de 4 ms ── */
  const mat={};let essieux=null;
  const ORDRE=['joints','traverses','maillons','rose','ruisseau','torrent','rouleaux','lattes','groupe','foule'];
  const aFaire=()=>{const L=Object.keys(MATIERES_SON.liste),p=k=>/^(linguet|cran|verrou|bouton)/.test(k)?-1:ORDRE.includes(k)?ORDRE.indexOf(k):/^cri/.test(k)?1.5:20;return L.sort((a,b)=>p(a)-p(b));};
  function pose(nom,x){const b=ac.createBuffer(1,x.length,MATIERES_SON.FE);b.getChannelData(0).set(x);mat[nom]=b;}
  function fabrique(){
    essieux=fournit('essieux',null)||MATIERES_SON.ESSIEUX;let fini=false;
    const tranches=()=>{if(fini)return;fini=true;const L=aFaire().filter(k=>!mat[k]);let g=null,nom='';
      const pas=()=>{const t=performance.now();while(performance.now()-t<4){if(!g){nom=L.shift();if(!nom)return;g=MATIERES_SON.liste[nom](essieux);}const r=g.next();if(r.done){pose(nom,r.value);g=null;}}setTimeout(pas,20);};pas();};
    try{const W=new Worker(URL.createObjectURL(new Blob(['const MATIERES_SON=('+fabriqueMatieres+')();onmessage=e=>{for(const k of e.data.L){const g=MATIERES_SON.liste[k](e.data.E);let r;do r=g.next();while(!r.done);const x=r.value.slice();postMessage([k,x],[x.buffer]);}postMessage(null);};'],{type:'text/javascript'})));
      W.onmessage=e=>{if(e.data)pose(...e.data);else W.terminate();};W.onerror=()=>{W.terminate();tranches();};W.postMessage({L:aFaire(),E:essieux});
    }catch(e){tranches();}
  }

  /* ── Écoute : le micro est au-dessus du centre de la vue, d'autant plus haut que l'on voit large ── */
  // position (m) → g : volume (distance, puis sortie du cadre), p : panoramique, c : coupure des aigus (Hz, absorption par l'air)
  function ecoute(x,z){
    if(x==null||typeof cam==='undefined')return {g:1,p:0,c:16000};
    const s=Math.max(.3,cam.s),vue=(typeof VW!=='undefined'?VW:800)/s,d=Math.hypot(x-cam.x,z-cam.z),D=Math.hypot(d,240/s);
    return {g:Math.min(1,1.5/(1+D/30))/(1+Math.pow(d/(1.1*vue),2)),p:clamp((x-cam.x)/(vue*.6),-.85,.85),c:clamp(17000/(1+D/70),1200,16000)};}
  const T=(p,v,tau)=>p.setTargetAtTime(v,ac.currentTime,tau||.08);
  const panneau=()=>ac.createStereoPanner?ac.createStereoPanner():null; // absent des vieux téléphones : son au centre
  // chaîne de sortie commune : gain → coupure des aigus → panoramique → sorties directe et réverbérée
  function sortie(E,wet){
    const g=ac.createGain(),f=ac.createBiquadFilter(),p=panneau(),w=ac.createGain();f.type='lowpass';f.frequency.value=E.c;f.Q.value=.3;w.gain.value=wet;
    g.connect(f);const o=p||f;if(p){p.pan.value=E.p;f.connect(p);}o.connect(sec);o.connect(w);w.connect(envoi);
    return {g,f,p,coupe(){for(const n of [g,f,p,w])if(n)n.disconnect();}};}
  const vit=()=>ac&&!muted&&G.speed!==0&&!cache;
  const vr=(v,k)=>v*(1+rnd(-k,k)); // variation aléatoire de hauteur, de timbre ou de volume

  /* ── Sons brefs ── */
  let brefs=0;const MAX_BREFS=70,dernier={}; // au-delà, un son de plus ne s'entendrait pas : économisé (téléphone)
  // lieu d'un ou plusieurs sons brefs : une seule chaîne de sortie, libérée après `duree` s
  function lieuSon(x,z,vol,wet,duree){const E=ecoute(x,z),o=sortie(E,wet==null?.5:wet);o.g.gain.value=vol*E.g;setTimeout(()=>o.coupe(),(duree+1)*1000+500);return o.g;}
  function joue(nom,dst,t,vol,taux){ // une variante du son `nom` (jamais deux fois la même de suite) ; rien si la matière n'est pas encore prête
    let i=Math.floor(Math.random()*MATIERES_SON.nombre[nom]);if(i===dernier[nom])i=(i+1)%MATIERES_SON.nombre[nom];
    const b=mat[nom+i];if(!b||brefs>=MAX_BREFS)return;dernier[nom]=i;
    const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.playbackRate.value=taux||vr(1,.05);g.gain.value=vol;s.connect(g);g.connect(dst);
    brefs++;s.onended=()=>{brefs--;s.disconnect();g.disconnect();};s.start(Math.max(ac.currentTime,t));}
  function souffle(dst,t,f,vol,att,dur){ // petit vérin : bref souffle étouffé
    if(!mat.rose)return;const s=ac.createBufferSource(),h=ac.createBiquadFilter(),g=ac.createGain();s.buffer=mat.rose;h.type='bandpass';h.frequency.value=f;h.Q.value=.6;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.setTargetAtTime(0,t+att,dur/4);s.connect(h);h.connect(g);g.connect(dst);s.start(t,Math.random()*7,dur+att+.1);}
  // signal électrique du pupitre ou du quai : onde riche dans un petit haut-parleur ; coups = [début, durée]
  function signal(dst,f,vol,corps,coups){const t0=ac.currentTime+.01,o=ac.createOscillator(),g=ac.createGain(),fin=coups[coups.length-1];o.type='square';o.frequency.value=f;g.gain.value=0;
    for(const [t,d] of coups){g.gain.setTargetAtTime(vol,t0+t,.004);g.gain.setTargetAtTime(0,t0+t+d,.012);}
    for(const [fc,q,a] of corps){const b=ac.createBiquadFilter(),k=ac.createGain();b.type='bandpass';b.frequency.value=fc;b.Q.value=q;k.gain.value=a;o.connect(b);b.connect(k);k.connect(g);}
    g.connect(dst);o.start(t0);o.stop(t0+fin[0]+fin[1]+.15);}

  /* ── Voix continues ──
     Roulement et mécanique : exc = aspérités lues à la vitesse v (matière écrite en mètres à v0 m/s) à travers les résonances fixes de la voie res [type, Hz, Q, volume] ;
     grave(v), chant(v) : bruit filtré [Hz, volume] ou [Hz, Q, volume] ; moteur(v) : ronflement [Hz, volume]. Fonds : lit = matière jouée deux fois à des vitesses un peu différentes, à gauche
     et à droite : la boucle ne revient jamais à l'identique ; filtre [type, Hz, Q]. n : volume de la voix ; wet : part réverbérée. */
  const VOIX={
    acier:{exc:'joints',v0:10,res:[['bandpass',165,2.5,.8],['bandpass',430,4,.7],['bandpass',1150,3,.5],['highpass',2600,.7,.25]],grave:v=>[90+20*v,.9],chant:v=>[150+11*v,4,1.1],n:1.3,wet:.35},
    bob:{exc:'joints',v0:10,res:[['bandpass',140,2,.6],['bandpass',330,3,.4]],grave:v=>[80+17*v,1],chant:v=>[215+4*v,2,1],n:1.2,wet:.3},
    bois:{exc:'traverses',v0:10,res:[['bandpass',64,1.4,.9],['bandpass',138,2,1],['bandpass',300,2.2,.8],['bandpass',790,1.5,.6],['bandpass',1900,1.1,.4]],grave:v=>[70+9*v,.9],n:1.35,wet:.4},
    chaine:{exc:'maillons',v0:2.5,res:[['bandpass',240,2,.8],['bandpass',760,3,.9],['bandpass',1900,2,.7],['highpass',3500,.7,.35]],grave:()=>[130,.5],chant:v=>[290+38*v,14,.7],moteur:v=>[47+.8*v,.09],n:.5,wet:.4},
    pneus:{exc:'rouleaux',v0:1.4,res:[['bandpass',120,2,.5],['bandpass',480,2,.25]],grave:()=>[190,.4],chant:v=>[340+55*Math.min(8,v),9,.9],moteur:v=>[52+9*Math.min(8,v),.1],n:.38,wet:.3},
    tapis:{exc:'rouleaux',v0:1.4,res:[['bandpass',105,2,.9],['bandpass',255,2,.7],['bandpass',640,3,.4]],grave:()=>[120,.6],moteur:v=>[49+v,.07],n:.38,wet:.3},
    planches:{exc:'lattes',v0:1.4,res:[['bandpass',205,3,.9],['bandpass',470,4,.9],['bandpass',980,4,.7],['bandpass',1750,3,.4]],grave:()=>[130,.4],moteur:v=>[49+v,.06],n:.5,wet:.35},
    canal:{lit:'ruisseau',n:.24,wet:.2}, clapot:{lit:'ruisseau',filtre:['bandpass',520,.8],n:.6,wet:.2}, torrent:{lit:'torrent',n:1,wet:.3},
    foule:{lit:'foule',filtre:['bandpass',620,.35],n:.36,wet:.35}, groupe:{lit:'groupe',n:.3,wet:.25},
    vent:{lit:'rose',filtre:['bandpass',320,.7],n:.5,wet:0}, feuillage:{lit:'rose',filtre:['bandpass',3800,.6],n:.4,wet:0}, course:{lit:'rose',filtre:['bandpass',700,.4],n:1,wet:0},
    pluie:{lit:'pluie',n:.7,wet:0}
  };
  const voix=new Map(),MAX_VOIX=7; // MAX_VOIX : voix placées dans l'espace jouées ensemble, les plus fortes d'abord
  function boucle(b,dst,taux){const s=ac.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=taux||1;s.connect(dst);s.start(ac.currentTime,Math.random()*b.duration);return s;}
  function filtre(type,f,q,vol,dst){const b=ac.createBiquadFilter(),g=ac.createGain();b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=vol;b.connect(g);g.connect(dst);return b;}
  function creeVoix(type,E){
    const D=VOIX[type];if(!mat[D.lit||D.exc]||!mat.rose)return null; // matière pas encore prête : au prochain passage
    const o=sortie(E,D.wet),src=[],V={type,D,o,n:0,vide:0};o.g.gain.value=0;
    if(D.lit){let dst=o.g;if(D.filtre){V.f=filtre(...D.filtre,1,o.g);dst=V.f;}
      const cotes=[-.55,.55].map((c,i)=>{const s=boucle(mat[D.lit],i&&!panneau()?dst:(V['p'+i]=panneau()||dst),i?.931:1);if(V['p'+i]!==dst){V['p'+i].pan.value=c;V['p'+i].connect(dst);}return s;});src.push(...cotes);}
    else{V.exc=boucle(mat[D.exc],o.g);V.exc.disconnect();src.push(V.exc);for(const [t,f,q,a] of D.res)V.exc.connect(filtre(t,f,q,a,o.g));
      const r=boucle(mat.rose,o.g);r.disconnect();src.push(r);
      r.connect(V.grave=filtre('lowpass',100,.7,D.grave(0)[1],o.g));if(D.chant)r.connect(V.chant=filtre('bandpass',200,D.chant(0)[1],D.chant(0)[2],o.g));
      if(D.moteur){const m=V.moteur=ac.createOscillator(),g=ac.createGain(),h=[0,1,.7,.5,.18,.3,.1,.16,.06,.05,.08];m.setPeriodicWave(ac.createPeriodicWave(new Float32Array(h.length),new Float32Array(h)));
        g.gain.value=D.moteur(0)[1];m.connect(g);g.connect(o.g);m.start();src.push(m);}}
    V.fin=()=>{for(const s of src){s.stop();s.disconnect();}o.coupe();};return V;}
  function regleVoix(V,q){ // q : {n volume 0…1, v vitesse, x, z, f coupure du fond}
    const E=q.E,D=V.D;T(V.o.g.gain,q.n*D.n*E.g,q.tau||.09);T(V.o.f.frequency,E.c);if(V.o.p)T(V.o.p.pan,E.p);
    if(V.exc){const v=q.v;T(V.exc.playbackRate,clamp(v/D.v0,.02,6));T(V.grave.frequency,D.grave(v)[0]);if(V.chant)T(V.chant.frequency,D.chant(v)[0]);if(V.moteur)T(V.moteur.frequency,D.moteur(v)[0],.25);}
    else if(q.f&&V.f)T(V.f.frequency,q.f,.3);}
  function regleTout(L){
    const places=L.filter(q=>q.x!=null).sort((a,b)=>b.n*b.E.g-a.n*a.E.g),garde=new Set(L.filter(q=>q.x==null).concat(places.slice(0,MAX_VOIX)).filter(q=>q.n*q.E.g>.004));
    for(const q of garde){let V=voix.get(q.id);if(V&&V.type!==q.type){V.fin();voix.delete(q.id);V=null;}if(!V){V=creeVoix(q.type,q.E);if(!V)continue;voix.set(q.id,V);}V.vide=0;V.vu=true;regleVoix(V,q);}
    for(const [id,V] of voix){if(V.vu){V.vu=false;continue;}if(!V.vide)T(V.o.g.gain,0,.12);if(++V.vide>24){V.fin();voix.delete(id);}}} // éteinte en fondu, supprimée après 1,2 s

  /* ── Ambiance : foule autour du centre de la vue, vent et feuillage selon la météo, pluie, oiseaux ── */
  let rafale=0,rafaleBut=0,rafaleT=0,oiseauT=2,fouleT=0,pres=0;
  function monde(){let s=0;const compte=(L,f)=>{for(const p of L){const x=p.x-cam.x,z=p.z-cam.z,r=Math.min(60,VW/cam.s*.6);s+=(f||1)/(1+(x*x+z*z)/(r*r));}}; // visiteurs entendus, les plus proches comptent le plus
    compte(G.queue);compte(G.walkers);if(typeof strollers!=='undefined')compte(strollers,.7);return s;}
  function ambiance(dt,L){
    const w=G.wx.type,E=ecoute(null),haut=ecoute(cam.x,cam.z).g; // haut : 1 au plus près, faible en vue d'ensemble
    if((fouleT-=dt)<=0){fouleT=.5;pres=monde();}
    const aff=clamp(G.crowd==null?1:G.crowd,0,3),calme=w==='storm'?.35:w==='rain'?.6:1;
    L.push({id:'foule',type:'foule',E,tau:.8,n:Math.min(1,calme*((G.open?.16:.06)*Math.sqrt(aff)+Math.sqrt(pres)/13*(.35+.65*haut)))}); // lieu animé même loin des files (ESTIMÉ), plus calme attraction fermée
    L.push({id:'groupe',type:'groupe',E,tau:.6,n:Math.min(1,calme*haut*haut*Math.min(1,pres/7)*.8)});
    if((rafaleT-=dt)<=0){rafaleT=rnd(1.5,5);rafaleBut=Math.random();}rafale+=(rafaleBut-rafale)*Math.min(1,dt*.6);
    const force=(w==='storm'?.75:w==='warn'?.5:w==='rain'?.3:.14)*(.45+.9*rafale);
    L.push({id:'vent',type:'vent',E,tau:.5,n:force,f:220+520*force},{id:'feuillage',type:'feuillage',E,tau:.5,n:force*force*.5});
    if(w==='rain'||w==='storm')L.push({id:'pluie',type:'pluie',E,tau:1,n:w==='storm'?.85:.45});
    if((oiseauT-=dt)<=0){oiseauT=rnd(3,12);
      if(w==='clear'){N.oiseau++;const a=Math.random(),nom=a<.4?'moineau':a<.65?'merle':a<.88?'mesange':'ramier',loin=rnd(.25,1),o=sortie({p:rnd(-.8,.8),c:2500+7000*loin},.9);o.g.gain.value=.05*loin;joue(nom,o.g,ac.currentTime,1,vr(1,.04));setTimeout(()=>o.coupe(),6000);}}}

  /* ── Lift à chaîne : linguets des anti-retours, à l'heure exacte (programmés un peu d'avance, sans dépendre des images) ── */
  let clacT=0;
  function linguets(L,LS){const t=ac.currentTime;if(clacT<t)clacT=t+.03;if(clacT>t+.16)return;const d=lieuSon(L.x,L.z,.34*LS.gain,.5,.6);
    while(clacT<t+.16){joue('linguet',d,clacT,vr(.8,.25),vr(1,.04));clacT+=LS.pitch/L.v*vr(1,.035);}}

  /* ── Freins : rendu d'origine, à ne pas modifier (propriétaire, 25/12) ; micro-test « sons » ── */
  function spat(x,z){if(x==null||typeof cam==='undefined')return {g:1,p:0};const d=Math.hypot(x-cam.x,z-cam.z),near=Math.max(6,180/Math.max(.5,cam.s));
    return {g:clamp(1/(1+Math.pow(d/near,2)),.04,1),p:clamp((x-cam.x)*cam.s/Math.max(200,(typeof VW!=='undefined'?VW:800)/2),-.9,.9)};}
  function out(node,x,z,wet){const S=spat(x,z),g=ac.createGain();g.gain.value=S.g;node.connect(g);let o=g;
    if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=S.p;g.connect(p);o=p;}o.connect(master);const w=ac.createGain();w.gain.value=wet;o.connect(w);w.connect(verb);}
  function nb(t,type,f,q,vol,att,dur,dst){const s=ac.createBufferSource();s.buffer=noise;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(fl);fl.connect(g);g.connect(dst);s.start(t,Math.random()*1.5);s.stop(t+dur+.05);return fl;}
  function air(x,z,vol,dur){ // relâchement d'air comprimé : souffle aigu à attaque nette, deux bandes, queue qui s'éteint
    const t=ac.currentTime+.005,bus=ac.createGain();out(bus,x,z,.35);const f=nb(t,'highpass',vr(2600,.15),.7,vol,.006,dur,bus);f.frequency.setValueAtTime(vr(3400,.1),t);f.frequency.exponentialRampToValueAtTime(1800,t+dur);
    nb(t,'bandpass',vr(6200,.12),1.4,vol*.6,.004,dur*.7,bus);nb(t,'bandpass',vr(900,.2),2,vol*.15,.01,dur*.4,bus);}
  function clack(x,z,vol){ // action mécanique : impact bref, trois résonances métalliques, coup sourd
    const t=ac.currentTime+.005,bus=ac.createGain();out(bus,x,z,.6);nb(t,'bandpass',vr(1900,.15),.9,vol,.0015,.03,bus);
    for(const f of [vr(870,.08),vr(2330,.08),vr(3720,.08)])nb(t,'bandpass',f,vr(28,.2),vol*.5,.001,vr(.18,.3),bus);
    const f=vr(115,.1),v=vol*.8,o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+.07*.3);
    g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.07);o.connect(g);g.connect(bus);o.start(t);o.stop(t+.07+.02);}
  function frottement(){ // entrée en zone de freinage
    const t=ac.currentTime,s=ac.createBufferSource();s.buffer=noise;s.loop=true;const fl=ac.createBiquadFilter();fl.type='highpass';fl.frequency.value=3200;fl.Q.value=.7;const g=ac.createGain();
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18,t+.06);g.gain.exponentialRampToValueAtTime(.0001,t+1.1);s.connect(fl);fl.connect(g);g.connect(master);s.start(t,Math.random());s.stop(t+1.1+.1);}

  /* ── Annonces au micro (noyau/annonces.js) : carillon, puis voix française de l'appareil, ambiance baissée ──
     La voix ne passe pas par Web Audio : ni effet de haut-parleur, ni placement, et sa qualité dépend de l'appareil. Sans voix française : carillon seul (le texte est au journal). */
  let micro=null; // annonce en cours {m : minuteries, u : phrase}
  const voixFr=()=>{const V=PAROLE?PAROLE.getVoices().filter(v=>/^fr/i.test(v.lang)):[],f=t=>V.find(t);return f(v=>v.localService&&/^fr[-_]FR/i.test(v.lang))||f(v=>v.localService)||V[0]||null;}; // de préférence une voix de l'appareil, qui marche hors ligne
  function carillon(){const t0=ac.currentTime+.05,h=ac.createBiquadFilter();h.type='bandpass';h.frequency.value=1100;h.Q.value=.5;h.connect(apres);
    [784,659.3,523.3].forEach((f,i)=>{for(const [k,a,d] of [[1,.3,.5],[2,.09,.3],[3.01,.04,.16]]){const o=ac.createOscillator(),g=ac.createGain(),t=t0+i*.45;o.frequency.value=f*k;g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(a,t+.008);g.gain.setTargetAtTime(0,t+.008,d);o.connect(g);g.connect(h);o.start(t);o.stop(t+d*6);}});
    return h;}
  function finAnnonce(){if(!micro)return;const a=micro;micro=null;a.m.forEach(clearTimeout);a.h.disconnect();if(a.u)PAROLE.cancel();if(actif)for(const g of [sec,envoi])T(g.gain,1,.5);}
  function annonce(texte){ // rend faux si le micro est pris, le son coupé ou le jeu en pause
    if(!vit()||!actif||micro)return false;N.annonce++;for(const g of [sec,envoi])T(g.gain,.3,.25);
    const a=micro={m:[],h:carillon(),u:null},fin=()=>{if(micro===a)finAnnonce();};
    a.m.push(setTimeout(()=>{const v=voixFr();if(!v){a.m.push(setTimeout(fin,1500));return;}
      const u=a.u=new SpeechSynthesisUtterance(texte);u.voice=v;u.lang=v.lang;u.rate=.95;u.onend=u.onerror=fin;a.m.push(setTimeout(fin,30000));PAROLE.speak(u);},1900)); // 30 s : certains appareils ne signalent pas la fin
    return true;}
  addEventListener('pagehide',()=>{if(micro)finAnnonce();}); // partie quittée : la voix ne continue pas sur la page suivante

  /* ── Pause, page cachée : fondu, puis contexte suspendu ── */
  let actif=false,depuis=0,pasT=0,cache=document.hidden;
  function marche(m){if(m===actif)return;actif=m;depuis=ac.currentTime;if(!m)finAnnonce();for(const g of [sec,envoi]){g.gain.cancelScheduledValues(ac.currentTime);T(g.gain,m?1:0,m?.15:.05);}}
  document.addEventListener('visibilitychange',()=>{cache=document.hidden;if(ac&&cache){marche(false);setTimeout(()=>{if(cache)endors();},400);}});

  return {init,N,muted:()=>muted,pret:()=>Object.keys(mat).length/Object.keys(MATIERES_SON.liste).length, // pret : part des matières calculées, 0 à 1
    audible:nom=>[...voix.keys()].includes(nom), // voix en cours (tests)
    toggle(){muted=!muted;if(ac)master.gain.value=muted?0:.8;if(muted)finAnnonce();init();if(muted)endors();return muted;},
    brake(){if(vit())frottement();},
    brakeOff(x,z){N.brakeOff++;if(vit())air(x,z,vr(.22,.2),vr(.45,.2));},   // frein qui se desserre : relâchement d'air
    brakeOn(x,z){N.brakeOn++;if(vit())clack(x,z,vr(.3,.15));},              // frein qui se serre : claquement métallique
    bell(x,z){N.depart++;if(!vit())return;const d=lieuSon(x,z,1,.6,1);signal(d,118,.3,[[820,1.6,1],[1750,3,.7],[2900,4,.4]],[[0,.42]]);}, // départ : ronfleur du quai
    resAir(x,z){N.resAir++;if(!vit())return;const t=ac.currentTime+.01,d=lieuSon(x,z,.42,.5,1);souffle(d,t,1500,.5,.03,.35);for(let i=0;i<6;i++)joue('verrou',d,t+.05+i*rnd(.03,.06),vr(.5,.4),vr(1.15,.1));}, // sécurités déverrouillées : les verrous lâchent l'un après l'autre
    resClose(x,z){N.resClose++;if(!vit())return;const t0=ac.currentTime+.01,d=lieuSon(x,z,.45,.4,2); // sécurités qui se ferment : crans de plus en plus serrés, puis le verrou
      for(let b=0;b<2;b++){let t=t0+rnd(.05,.55),dt=rnd(.08,.12);for(let i=0,n=5+Math.floor(Math.random()*4);i<n;i++){joue('cran',d,t,vr(.5,.3));t+=dt*vr(1,.2);dt*=.9;}joue('verrou',d,t,vr(.6,.2),vr(1.3,.06));}},
    portillons(x,z,ouvre){N.portillons++;if(!vit())return;const t=ac.currentTime+.01,d=lieuSon(x,z,.3,.5,1.5);souffle(d,t,1100,.35,.05,.5); // vérins, puis les vantaux en butée
      for(let i=0;i<5;i++)joue('verrou',d,t+(ouvre?.5:.62)+i*rnd(.015,.06),vr(.55,.35),vr(.85,.1));},
    annonce,
    bouton(){N.bouton++;if(vit())joue('bouton',lieuSon(null,null,.16,.1,.3),ac.currentTime,1);},
    alarm(){N.alarme++;if(vit())signal(lieuSon(null,null,1,.15,2),960,.12,[[960,1.5,1],[2880,4,.6],[4800,5,.3]],[0,1,2,3].map(i=>[i*.3,.17]));}, // avertisseur du pupitre
    thunder(){N.tonnerre++;if(!vit())return;const t=ac.currentTime;if(t-(dernier.eclair||-9)<4)return;dernier.eclair=t;const loin=Math.random(),b=mat[loin<.4?'tonnerre0':'tonnerre1'];if(!b)return; // l'éclair d'abord ; plus il est loin, plus le tonnerre tarde, faible et sourd
      const o=sortie({p:rnd(-.5,.5),c:5000-4300*loin},.5),s=ac.createBufferSource();o.g.gain.value=.95-.5*loin;s.buffer=b;s.playbackRate.value=vr(.95,.1);s.connect(o.g);s.start(t+.15+2.6*loin);s.onended=()=>o.coupe();},
    // cris des passagers d'un véhicule qui plonge : n passagers, un sur trois se fait entendre, décalés ; force 0…1 selon la descente
    scream(n,x,z,force){N.cri++;if(!vit()||!n)return;const k=Math.min(8,Math.ceil(n/3*(force||1))),d=lieuSon(x,z,1.1/Math.sqrt(k),.7,4),t=ac.currentTime;
      for(let i=0;i<k;i++)joue('cri',d,t+rnd(0,.25+.12*k),vr(.75,.35)*(.6+.4*(force||1)),vr(1,.08));},
    gerbe(force,x,z){N.gerbe++;if(vit()){const f=clamp(force/12,.2,1);joue('gerbe',lieuSon(x,z,.75*f,.5,3),ac.currentTime,1,1.25-.35*f);}}, // bas d'une descente dans l'eau, force : vitesse (m/s)
    coque(x,z,force){N.coque++;if(vit())joue('coque',lieuSon(x,z,.45*clamp(force,.15,1),.4,1),ac.currentTime,1);},
    /* À chaque image. o.sources : voix placées {id, type (VOIX), v (m/s), n (0…1), x, z} de chaque couche ; o.lift : véhicule tiré {v, x, z, roue} ou null ; o.wind : vent de la course (caméra qui suit un
       véhicule). o.rumble (ancienne couche sans sources) : roulement non placé. dt = 0 (fenêtre ouverte) : silence. */
    update(dt,o){
      const p=G.speed!==0&&dt>0,L=o.lift,on=!!(L&&p);if(on!==liftOn){liftOn=on;N[on?'liftStart':'liftStop']++;} // espion : marche / arrêt de la chaîne
      // SITE.liftSound = {antiRollback (défaut : oui sauf bob et lift à roues de traction), gain, pitch (m de chaîne entre deux clacs, défaut 0,5)}
      const LS=Object.assign({antiRollback:SITE.kind!=='bob',gain:1,pitch:.5},SITE.liftSound);if(L&&L.roue)LS.antiRollback=false; // roues de traction : pas d'anti-retour (ESTIMÉ)
      const crans=on&&LS.antiRollback&&L.v>.05;if(crans){crantT-=dt*L.v/LS.pitch;if(crantT<=0){crantT=1;N.liftClick++;}}
      if(!ac)return;if(muted||cache)return;
      if(!p){marche(false);if(ac.currentTime-depuis>2.5)endors();return;} // les derniers freins ont le temps de s'éteindre
      reveille();marche(true);if((pasT+=dt)<.05)return;const pas=pasT;pasT=0; // 20 réglages par seconde suffisent, les fondus font le reste
      const S=(o.sources||[]).slice();
      if(!o.sources&&o.rumble>.005)S.push({id:'roulement',type:'acier',v:o.rumble*80,n:Math.min(1,o.rumble*2.5)});
      if(on)S.push({id:L.roue?'liftR':'liftC',type:L.roue?'pneus':'chaine',v:L.v,n:LS.gain,x:L.x,z:L.z});
      if(o.wind>.003)S.push({id:'course',type:'course',n:Math.min(1,o.wind*2.2),f:350+3600*o.wind});
      for(const q of S)q.E=ecoute(q.x,q.z);
      ambiance(pas,S);regleTout(S);if(crans)linguets(L,LS);}
  };
})();
