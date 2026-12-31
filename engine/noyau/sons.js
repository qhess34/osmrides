'use strict';
/* ══════════ SON : mélangeur (docs/ref/sons.md) ══════════
   Son coupé par défaut (bouton Son). Tout est synthétisé : échantillons calculés par MATIERES_SON (sons-matieres.js) et filtres Web Audio. Trois sortes de sons :
   - voix continues (roulement, chaîne, eau, foule, pluie…) : décrites à chaque image par update(dt, o), créées à la demande, éteintes en fondu puis supprimées ;
   - sons brefs (cri, gerbe, bouton…) : joue(nom, …), une variante au hasard ;
   - freins (brake, brakeOn, brakeOff) : timbre d'origine, conservé (volume doublé le 31/12, FORT ; propriétaire, 25/12 : « à l'exception des bruits de freins ») ; ils ont leur propre sortie, hors du limiteur.
   Autres rendus d'origine gardés à sa demande (29/12) : roulement acier et bois, lift à roues, cliquetis du lift à chaîne (sans son bruit continu), lapbars, signal de départ, foule.
   Le reste passe par un limiteur (jamais de saturation) et se tait en fondu en pause, fenêtre d'aide ouverte ou page cachée ; le contexte audio est alors suspendu (aucun calcul).
   sfx.N (compteurs) : espion pour les tests (appels même sans contexte audio). Volumes, distances et timbres ESTIMÉS. */
const sfx=(()=>{
  let ac=null,master,noise,verb,muted=true,crantT=0,liftOn=false;
  const N={brakeOn:0,brakeOff:0,resAir:0,resClose:0,liftClick:0,liftStart:0,liftStop:0,cri:0,gerbe:0,depart:0,bouton:0,alarme:0,tonnerre:0,oiseau:0,coque:0,annonce:0};

  /* ── Mise en route ── */
  const PAROLE=window.speechSynthesis&&window.SpeechSynthesisUtterance?window.speechSynthesis:null; // synthèse vocale de l'appareil (absente : carillon seul)
  let sec,envoi,apres,brut; // brut : sortie des sons d'origine gardés par le propriétaire (sans limiteur) ; apres : sortie du limiteur ; sec, envoi : sorties directe et réverbérée de tout ce qui n'est pas un frein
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
    sec=ac.createGain();envoi=ac.createGain();brut=ac.createGain();for(const g of [sec,envoi,brut])g.gain.value=0;brut.connect(master);
    apres=ac.createGain();apres.gain.value=.55;sec.connect(lim);lim.connect(apres);apres.connect(master); // le limiteur de Web Audio remonte le niveau de lui-même : ramené ici
    envoi.connect(verb);fabrique();
  }
  const reveille=()=>{if(ac&&ac.state!=='running'&&ac.resume)Promise.resolve(ac.resume()).catch(()=>{});};
  const endors=()=>{if(ac&&ac.state==='running'&&ac.suspend)ac.suspend().catch(()=>{});};

  /* ── Matières : calculées hors du fil du jeu (Worker fait du texte de MATIERES_SON), sinon par tranches de 4 ms ── */
  const mat={};let essieux=null;
  const ORDRE=['joints','rose','ruisseau','torrent','rouleaux','lattes'];
  const aFaire=()=>{const L=Object.keys(MATIERES_SON.liste),p=k=>/^(bouton)/.test(k)?-1:ORDRE.includes(k)?ORDRE.indexOf(k):/^cri/.test(k)?1.5:20;return L.sort((a,b)=>p(a)-p(b));};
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
  // signal électrique du pupitre ou du quai : onde riche dans un petit haut-parleur ; coups = [début, durée]
  function signal(dst,f,vol,corps,coups){const t0=ac.currentTime+.01,o=ac.createOscillator(),g=ac.createGain(),fin=coups[coups.length-1];o.type='square';o.frequency.value=f;g.gain.value=0;
    for(const [t,d] of coups){g.gain.setTargetAtTime(vol,t0+t,.004);g.gain.setTargetAtTime(0,t0+t+d,.012);}
    for(const [fc,q,a] of corps){const b=ac.createBiquadFilter(),k=ac.createGain();b.type='bandpass';b.frequency.value=fc;b.Q.value=q;k.gain.value=a;o.connect(b);b.connect(k);k.connect(g);}
    g.connect(dst);o.start(t0);o.stop(t0+fin[0]+fin[1]+.15);}

  /* ── Voix continues ──
     Roulement et mécanique : exc = aspérités lues à la vitesse v (matière écrite en mètres à v0 m/s) à travers les résonances fixes de la voie res [type, Hz, Q, volume] ;
     grave(v), chant(v) : bruit filtré [Hz, volume] ou [Hz, Q, volume] ; moteur(v) : ronflement [Hz, volume]. Fonds : lit = matière jouée deux fois à des vitesses un peu différentes, à gauche
     et à droite : la boucle ne revient jamais à l'identique ; filtre [type, Hz, Q]. n : volume de la voix ; wet : part réverbérée. */
  const FORT=2; // roulement des trains et freins montés à la demande du propriétaire (31/12 : « pas assez fort ») : + 6 dB (ESTIMÉ), timbre inchangé
  const VOIX={
    bob:{exc:'joints',v0:10,res:[['bandpass',140,2,.6],['bandpass',330,3,.4]],grave:v=>[80+17*v,1],chant:v=>[215+4*v,2,1],n:1.2*FORT,wet:.3},
    tapis:{exc:'rouleaux',v0:1.4,res:[['bandpass',105,2,.9],['bandpass',255,2,.7],['bandpass',640,3,.4]],grave:()=>[120,.6],moteur:v=>[49+v,.07],n:.38,wet:.3},
    planches:{exc:'lattes',v0:1.4,res:[['bandpass',205,3,.9],['bandpass',470,4,.9],['bandpass',980,4,.7],['bandpass',1750,3,.4]],grave:()=>[130,.4],moteur:v=>[49+v,.06],n:.5,wet:.35},
    // sons d'origine préférés aux nouveaux (propriétaire, 29/12) : bruit filtré [type, Hz, Q], scie : moteur [Hz selon v] ; hors du limiteur, distance réglée comme les freins (spat)
    roulement:{origine:['lowpass',170,.8]}, foule:{origine:['bandpass',450,.5]}, pneus:{origine:['lowpass',140,1.2],scie:v=>70+v*9,n:.22},
    canal:{lit:'ruisseau',n:.24,wet:.2}, clapot:{lit:'ruisseau',filtre:['bandpass',520,.8],n:.6,wet:.2}, torrent:{lit:'torrent',n:1,wet:.3},
    vent:{lit:'rose',filtre:['bandpass',320,.7],n:.5,wet:0}, feuillage:{lit:'rose',filtre:['bandpass',3800,.6],n:.4,wet:0}, course:{lit:'rose',filtre:['bandpass',700,.4],n:1,wet:0},
    pluie:{lit:'pluie',n:.7,wet:0}
  };
  const voix=new Map(),MAX_VOIX=7; // MAX_VOIX : voix placées dans l'espace jouées ensemble, les plus fortes d'abord
  function boucle(b,dst,taux){const s=ac.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=taux||1;s.connect(dst);s.start(ac.currentTime,Math.random()*b.duration);return s;}
  function filtre(type,f,q,vol,dst){const b=ac.createBiquadFilter(),g=ac.createGain();b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=vol;b.connect(g);g.connect(dst);return b;}
  function voixOrigine(type,D){
    const g=ac.createGain(),[t,f,q]=D.origine,b=filtre(t,f,q,1,g),src=[boucle(noise,b)],V={type,D,o:{g},vide:0};g.gain.value=0;g.connect(brut);
    if(D.scie){const m=V.scie=ac.createOscillator(),k=filtre('lowpass',220,1,.35,g),h=ac.createOscillator(),l=ac.createGain();m.type='sawtooth';h.frequency.value=3.1;
      const trem=ac.createGain();trem.gain.value=1;l.gain.value=.12/.35;h.connect(l);l.connect(trem.gain);m.connect(trem);trem.connect(k);m.start();h.start();src.push(m,h);}
    V.fin=()=>{for(const s of src){s.stop();s.disconnect();}g.disconnect();};return V;}
  function creeVoix(type,E){
    const D=VOIX[type];if(D.origine)return voixOrigine(type,D);if(!mat[D.lit||D.exc]||!mat.rose)return null; // matière pas encore prête : au prochain passage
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
    const E=q.E,D=V.D;if(D.origine){T(V.o.g.gain,q.n*(D.n||1)*spat(q.x,q.z).g,.15);if(V.scie)T(V.scie.frequency,D.scie(q.v),.3);return;}
    T(V.o.g.gain,q.n*D.n*E.g,q.tau||.09);T(V.o.f.frequency,E.c);if(V.o.p)T(V.o.p.pan,E.p);
    if(V.exc){const v=q.v;T(V.exc.playbackRate,clamp(v/D.v0,.02,6));T(V.grave.frequency,D.grave(v)[0]);if(V.chant)T(V.chant.frequency,D.chant(v)[0]);if(V.moteur)T(V.moteur.frequency,D.moteur(v)[0],.25);}
    else if(q.f&&V.f)T(V.f.frequency,q.f,.3);}
  function regleTout(L){
    const places=L.filter(q=>q.x!=null).sort((a,b)=>b.n*b.E.g-a.n*a.E.g),garde=new Set(L.filter(q=>q.x==null).concat(places.slice(0,MAX_VOIX)).filter(q=>q.n*q.E.g>.004));
    for(const q of garde){let V=voix.get(q.id);if(V&&V.type!==q.type){V.fin();voix.delete(q.id);V=null;}if(!V){V=creeVoix(q.type,q.E);if(!V)continue;voix.set(q.id,V);}V.vide=0;V.vu=true;regleVoix(V,q);}
    for(const [id,V] of voix){if(V.vu){V.vu=false;continue;}if(!V.vide)T(V.o.g.gain,0,.12);if(++V.vide>24){V.fin();voix.delete(id);}}} // éteinte en fondu, supprimée après 1,2 s

  /* ── Ambiance : foule, vent et feuillage selon la météo, pluie, oiseaux ── */
  let rafale=0,rafaleBut=0,rafaleT=0,oiseauT=2;
  function ambiance(dt,L,oiseaux){
    const w=G.wx.type,E=ecoute(null);
    L.push({id:'foule',type:'foule',E,n:Math.min(.07,.012+G.queue.length/3000)}); // selon la file
    if((rafaleT-=dt)<=0){rafaleT=rnd(1.5,5);rafaleBut=Math.random();}rafale+=(rafaleBut-rafale)*Math.min(1,dt*.6);
    const force=(w==='storm'?.75:w==='warn'?.5:w==='rain'?.3:.14)*(.45+.9*rafale);
    L.push({id:'vent',type:'vent',E,tau:.5,n:force,f:220+520*force},{id:'feuillage',type:'feuillage',E,tau:.5,n:force*force*.5});
    if(w==='rain'||w==='storm')L.push({id:'pluie',type:'pluie',E,tau:1,n:w==='storm'?.85:.45});
    if(oiseaux&&(oiseauT-=dt)<=0){oiseauT=rnd(3,12);
      if(w==='clear'){N.oiseau++;const a=Math.random(),nom=a<.4?'moineau':a<.65?'merle':a<.88?'mesange':'ramier',loin=rnd(.25,1),o=sortie({p:rnd(-.8,.8),c:2500+7000*loin},.9);o.g.gain.value=.05*loin;joue(nom,o.g,ac.currentTime,1,vr(1,.04));setTimeout(()=>o.coupe(),6000);}}}

  /* ── Rendu d'origine, à ne pas modifier : freins (propriétaire, 25/12), cliquetis du lift à chaîne, lapbars et signal de départ (29/12) ; micro-test « sons » ── */
  function spat(x,z){if(x==null||typeof cam==='undefined')return {g:1,p:0};const d=Math.hypot(x-cam.x,z-cam.z),near=Math.max(6,180/Math.max(.5,cam.s));
    return {g:clamp(1/(1+Math.pow(d/near,2)),.04,1),p:clamp((x-cam.x)*cam.s/Math.max(200,(typeof VW!=='undefined'?VW:800)/2),-.9,.9)};}
  function out(node,x,z,wet){const S=spat(x,z),g=ac.createGain();g.gain.value=S.g;node.connect(g);let o=g;
    if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=S.p;g.connect(p);o=p;}o.connect(master);const w=ac.createGain();w.gain.value=wet;o.connect(w);w.connect(verb);}
  function nb(t,type,f,q,vol,att,dur,dst){const s=ac.createBufferSource();s.buffer=noise;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(fl);fl.connect(g);g.connect(dst);s.start(t,Math.random()*1.5);s.stop(t+dur+.05);return fl;}
  function air(x,z,vol,dur,k){ // relâchement d'air comprimé : souffle aigu à attaque nette, deux bandes, queue qui s'éteint
    const t=ac.currentTime+.005,bus=ac.createGain();if(k)bus.gain.value=k;out(bus,x,z,.35);const f=nb(t,'highpass',vr(2600,.15),.7,vol,.006,dur,bus);f.frequency.setValueAtTime(vr(3400,.1),t);f.frequency.exponentialRampToValueAtTime(1800,t+dur);
    nb(t,'bandpass',vr(6200,.12),1.4,vol*.6,.004,dur*.7,bus);nb(t,'bandpass',vr(900,.2),2,vol*.15,.01,dur*.4,bus);}
  function clack(x,z,vol,k){ // action mécanique : impact bref, trois résonances métalliques, coup sourd
    const t=ac.currentTime+.005,bus=ac.createGain();if(k)bus.gain.value=k;out(bus,x,z,.6);nb(t,'bandpass',vr(1900,.15),.9,vol,.0015,.03,bus);
    for(const f of [vr(870,.08),vr(2330,.08),vr(3720,.08)])nb(t,'bandpass',f,vr(28,.2),vol*.5,.001,vr(.18,.3),bus);
    knock(t,vr(115,.1),vol*.8,.07,bus);}
  function knock(t,f,vol,dur,dst){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+dur*.3);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(dst);o.start(t);o.stop(t+dur+.02);}
  const FORT_CLIQUET=2.5; // cliquetis montés à la demande du propriétaire (29/12) : + 8 dB (ESTIMÉ), timbre d'origine
  function cliquet(L,k){ // anti-retour du lift à chaîne : seul son de ce lift, aucun bruit continu ; k : SITE.liftSound.gain
    const t=ac.currentTime+.005,bus=ac.createGain();out(bus,L.x,L.z,.5);nb(t,'bandpass',vr(2400,.1),1.2,.09*k,.001,.012,bus);nb(t,'bandpass',vr(1750,.06),22,.05*k,.001,vr(.11,.2),bus);
    nb(t,'bandpass',vr(3300,.06),26,.03*k,.001,.07,bus);knock(t,vr(160,.1),.06*k,.05,bus);}
  function cremaillere(x,z){const t0=ac.currentTime+.01,bus=ac.createGain();out(bus,x,z,.4);
    const n=8+Math.floor(Math.random()*5),dt=vr(.028,.15);for(let i=0;i<n;i++){const t=t0+i*dt*(1+i*.04),v=.13*(1-i/n*.6);nb(t,'bandpass',vr(3100,.1),4,v,.0008,.018,bus);nb(t,'bandpass',vr(5200,.05),30,v*.4,.001,.04,bus);}}
  function note(f,vol,dur,delai){const t=ac.currentTime+delai,o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(f,t);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05);}
  function frottement(){ // entrée en zone de freinage
    const t=ac.currentTime,s=ac.createBufferSource();s.buffer=noise;s.loop=true;const fl=ac.createBiquadFilter();fl.type='highpass';fl.frequency.value=3200;fl.Q.value=.7;const g=ac.createGain();
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18,t+.06);g.gain.exponentialRampToValueAtTime(.0001,t+1.1);const k=ac.createGain();k.gain.value=FORT;s.connect(fl);fl.connect(g);g.connect(k);k.connect(master);s.start(t,Math.random());s.stop(t+1.1+.1);}

  /* ── Annonces au micro (noyau/annonces.js) : carillon, puis voix française de l'appareil, ambiance baissée ──
     La voix ne passe pas par Web Audio : ni effet de haut-parleur, ni placement, et sa qualité dépend de l'appareil. Sans voix française : carillon seul (le texte est au journal). */
  let micro=null; // annonce en cours {m : minuteries, u : phrase}
  const voixFr=()=>{const V=PAROLE?PAROLE.getVoices().filter(v=>/^fr/i.test(v.lang)):[],f=t=>V.find(t);return f(v=>v.localService&&/^fr[-_]FR/i.test(v.lang))||f(v=>v.localService)||V[0]||null;}; // de préférence une voix de l'appareil, qui marche hors ligne
  function carillon(){const t0=ac.currentTime+.05,h=ac.createBiquadFilter();h.type='bandpass';h.frequency.value=1100;h.Q.value=.5;h.connect(apres);
    [784,659.3,523.3].forEach((f,i)=>{for(const [k,a,d] of [[1,.3,.5],[2,.09,.3],[3.01,.04,.16]]){const o=ac.createOscillator(),g=ac.createGain(),t=t0+i*.45;o.frequency.value=f*k;g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(a,t+.008);g.gain.setTargetAtTime(0,t+.008,d);o.connect(g);g.connect(h);o.start(t);o.stop(t+d*6);}});
    return h;}
  function finAnnonce(){if(!micro)return;const a=micro;micro=null;a.m.forEach(clearTimeout);a.h.disconnect();if(a.u)PAROLE.cancel();if(actif)for(const g of [sec,envoi,brut])T(g.gain,1,.5);}
  function annonce(texte){ // rend faux si le micro est pris, le son coupé ou le jeu en pause
    if(!vit()||!actif||micro)return false;N.annonce++;for(const g of [sec,envoi,brut])T(g.gain,.3,.25);
    const a=micro={m:[],h:carillon(),u:null},fin=()=>{if(micro===a)finAnnonce();};
    a.m.push(setTimeout(()=>{const v=voixFr();if(!v){a.m.push(setTimeout(fin,1500));return;}
      const u=a.u=new SpeechSynthesisUtterance(texte);u.voice=v;u.lang=v.lang;u.rate=.95;u.onend=u.onerror=fin;a.m.push(setTimeout(fin,30000));PAROLE.speak(u);},1900)); // 30 s : certains appareils ne signalent pas la fin
    return true;}
  addEventListener('pagehide',()=>{if(micro)finAnnonce();}); // partie quittée : la voix ne continue pas sur la page suivante

  /* ── Pause, page cachée : fondu, puis contexte suspendu ── */
  let actif=false,depuis=0,pasT=0,cache=document.hidden;
  function marche(m){if(m===actif)return;actif=m;depuis=ac.currentTime;if(!m)finAnnonce();for(const g of [sec,envoi,brut]){g.gain.cancelScheduledValues(ac.currentTime);T(g.gain,m?1:0,m?.15:.05);}}
  document.addEventListener('visibilitychange',()=>{cache=document.hidden;if(ac&&cache){marche(false);setTimeout(()=>{if(cache)endors();},400);}});

  return {init,N,muted:()=>muted,pret:()=>Object.keys(mat).length/Object.keys(MATIERES_SON.liste).length, // pret : part des matières calculées, 0 à 1
    audible:nom=>[...voix.keys()].includes(nom), // voix en cours (tests)
    toggle(){muted=!muted;if(ac)master.gain.value=muted?0:.8;if(muted)finAnnonce();init();if(muted)endors();return muted;},
    brake(){if(vit())frottement();},
    brakeOff(x,z){N.brakeOff++;if(vit())air(x,z,vr(.22,.2),vr(.45,.2),FORT);},   // frein qui se desserre : relâchement d'air
    brakeOn(x,z){N.brakeOn++;if(vit())clack(x,z,vr(.3,.15),FORT);},              // frein qui se serre : claquement métallique
    bell(){N.depart++;if(vit()){note(880,.12,.6,0);note(1320,.08,.7,.14);}}, // départ : deux notes
    resAir(x,z){N.resAir++;if(vit())air(x,z,vr(.16,.2),.55);}, // sécurités : air relâché 0,5 s avant l'ouverture
    resClose(x,z){N.resClose++;if(vit())cremaillere(x,z);}, // sécurités qui se ferment : cliquetis rapide
    annonce,micro:()=>!!micro,
    bouton(){N.bouton++;if(vit())joue('bouton',lieuSon(null,null,.16,.1,.3),ac.currentTime,1);},
    alarm(){N.alarme++;if(vit())signal(lieuSon(null,null,1,.15,2),960,.12,[[960,1.5,1],[2880,4,.6],[4800,5,.3]],[0,1,2,3].map(i=>[i*.3,.17]));}, // avertisseur du pupitre
    thunder(){N.tonnerre++;if(!vit())return;const t=ac.currentTime;if(t-(dernier.eclair||-9)<4)return;dernier.eclair=t;const loin=Math.random(),b=mat[loin<.4?'tonnerre0':'tonnerre1'];if(!b)return; // l'éclair d'abord ; plus il est loin, plus le tonnerre tarde, faible et sourd
      const o=sortie({p:rnd(-.5,.5),c:5000-4300*loin},.5),s=ac.createBufferSource();o.g.gain.value=.95-.5*loin;s.buffer=b;s.playbackRate.value=vr(.95,.1);s.connect(o.g);s.start(t+.15+2.6*loin);s.onended=()=>o.coupe();},
    // cris des passagers d'un véhicule qui plonge : n passagers, décalés, 8 voix au plus : même cri dans toutes les descentes (propriétaire, 29/12)
    scream(n,x,z){N.cri++;if(!vit()||!n)return;const k=Math.min(8,n),d=lieuSon(x,z,1.1/Math.sqrt(k),.7,4),t=ac.currentTime;
      for(let i=0;i<k;i++)joue('cri',d,t+rnd(0,.25+.12*k),vr(.75,.35),vr(1,.08));},
    gerbe(force,x,z){N.gerbe++;if(vit()){const f=clamp(force/12,.2,1);joue('gerbe',lieuSon(x,z,.75*f,.5,3),ac.currentTime,1,1.25-.35*f);}}, // bas d'une descente dans l'eau, force : vitesse (m/s)
    coque(x,z,force){N.coque++;if(vit())joue('coque',lieuSon(x,z,.45*clamp(force,.15,1),.4,1),ac.currentTime,1);},
    /* À chaque image. o.sources : voix placées {id, type (VOIX), v (m/s), n (0…1), x, z} de chaque couche ; o.lift : véhicule tiré {v, x, z, roue} ou null ; o.wind : vent de la course (caméra qui suit un
       véhicule). o.rumble : roulement acier ou bois (0…0,5, non placé). dt = 0 (fenêtre ouverte) : silence. */
    update(dt,o){
      const p=G.speed!==0&&dt>0,L=o.lift,on=!!(L&&p);if(on!==liftOn){liftOn=on;N[on?'liftStart':'liftStop']++;} // espion : marche / arrêt de la chaîne
      // SITE.liftSound = {antiRollback (défaut : oui sauf bob et lift à roues de traction), gain, pitch (m de chaîne entre deux clacs, défaut 0,5)}
      const LS=Object.assign({antiRollback:SITE.kind!=='bob',gain:1,pitch:.5},SITE.liftSound);if(L&&L.roue)LS.antiRollback=false; // roues de traction : pas d'anti-retour (ESTIMÉ)
      let cran=false;if(on&&LS.antiRollback&&L.v>.05){crantT-=dt*L.v/LS.pitch;if(crantT<=0){crantT=1;N.liftClick++;cran=true;}}
      if(!ac)return;if(muted||cache)return;
      if(!p){marche(false);if(ac.currentTime-depuis>2.5)endors();return;} // les derniers freins ont le temps de s'éteindre
      reveille();marche(true);if(cran)cliquet(L,LS.gain*FORT_CLIQUET);if((pasT+=dt)<.05)return;const pas=pasT;pasT=0; // 20 réglages par seconde suffisent, les fondus font le reste
      const S=(o.sources||[]).slice();
      if(o.rumble>.004)S.push({id:'roulement',type:'roulement',n:o.rumble*FORT});
      if(on&&L.roue)S.push({id:'liftR',type:'pneus',v:L.v,n:LS.gain,x:L.x,z:L.z});
      if(o.wind>.003)S.push({id:'course',type:'course',n:Math.min(1,o.wind*2.2),f:350+3600*o.wind});
      for(const q of S)q.E=ecoute(q.x,q.z);
      ambiance(pas,S,o.oiseaux!==false);regleTout(S);}
  };
})();
