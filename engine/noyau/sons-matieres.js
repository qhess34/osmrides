'use strict';
/* ══════════ MATIÈRES SONORES : échantillons calculés au premier « Son activé » (docs/ref/sons.md) ══════════
   Aucun enregistrement : chaque son est calculé d'après ce qui le produit (chocs modaux, bulles d'eau, voix à formants, bruit filtré). Toutes les valeurs sont ESTIMÉES.
   MATIERES_SON.liste : nom → générateur qui rend un tableau d'échantillons à MATIERES_SON.FE Hz. Un générateur rend la main (yield) souvent : le mélangeur (sons.js) le fait avancer
   par petites tranches entre deux images, le jeu ne se fige pas. Les boucles sont refermées sur elles-mêmes (écriture modulo la longueur), sans raccord audible.
   Hasard propre à ce fichier et fixe : mêmes sons d'une partie à l'autre, mesurables par le banc d'essai (micro-test « sons »). */
function fabriqueMatieres(){ // fonction complète en elle-même : son texte est aussi exécuté dans un Worker (sons.js)
  const FE=22050,TAU=2*Math.PI;
  let graine=20261225;
  const alea=()=>(graine=(graine*16807)%2147483647)/2147483647;
  const entre=(a,b)=>a+alea()*(b-a),parmi=T=>T[Math.floor(alea()*T.length)];
  const sec=s=>Math.round(s*FE);

  /* ── Briques ── */
  // sinusoïde amortie : f (Hz), tau (s), amplitude ; écrite modulo la longueur de b
  function mode(b,i0,f,tau,amp){
    const n=Math.min(b.length,sec(tau*6)),w=TAU*f/FE,r=Math.exp(-1/(tau*FE)),a1=2*r*Math.cos(w),a2=-r*r;
    let y1=0,y2=-amp*Math.sin(w)/(r*r)*r;
    for(let i=0,k=i0%b.length;i<n;i++){const y=a1*y1+a2*y2;y2=y1;y1=y;b[k]+=y;if(++k===b.length)k=0;}
  }
  // bouffée de bruit à enveloppe attaque / amortissement, filtrée (coupe-bas à fb, coupe-haut à fh)
  function bouffee(b,i0,att,tau,amp,fb,fh){
    const na=Math.max(1,sec(att)),n=Math.min(b.length,na+sec(tau*6)),kh=1-Math.exp(-TAU*fh/FE),kb=1-Math.exp(-TAU*fb/FE);
    let h=0,h2=0,g=0;
    for(let i=0,k=i0%b.length;i<n;i++){
      h+=kh*(alea()*2-1-h);h2+=kh*(h-h2);g+=kb*(h2-g);
      b[k]+=(h2-g)*amp*(i<na?i/na:Math.exp(-(i-na)/(tau*FE)));if(++k===b.length)k=0;}
  }
  // bulle d'air dans l'eau : note brève dont la hauteur monte pendant qu'elle s'éteint
  function bulle(b,i0,f,amp,monte){
    const tau=14/f+.003,n=sec(tau*4.5);let ph=0;
    for(let i=0,k=i0%b.length;i<n;i++){const t=i/FE;ph+=TAU*f*(1+monte*t/tau*.2)/FE;b[k]+=Math.sin(ph)*amp*Math.exp(-t/tau)*Math.min(1,i/12);if(++k===b.length)k=0;}
  }
  // bruit rose (toutes les hauteurs à énergie égale par octave), refermé par fondu de puissance constante
  function* rose(n){
    const f=sec(.5),x=new Float32Array(n+f);let a=0,b=0,c=0;
    for(let i=0;i<n+f;i++){const w=alea()*2-1;a=.99765*a+w*.099046;b=.963*b+w*.2965164;c=.57*c+w*1.0526913;x[i]=(a+b+c+w*.1848)*.18;if(!(i&8191))yield;}
    for(let i=0;i<f;i++){const k=i/f;x[i]=x[i]*Math.sin(k*Math.PI/2)+x[n+i]*Math.cos(k*Math.PI/2);}
    return x.subarray(0,n);
  }
  // hasard lent et sans saut dans [0, 1], périodique sur n échantillons : pas de m échantillons
  function lent(n,m){const q=Math.max(2,Math.round(n/m)),v=Array.from({length:q},alea);
    return i=>{const u=i/n*q,k=Math.floor(u),t=u-k,s=t*t*(3-2*t);return v[k%q]*(1-s)+v[(k+1)%q]*s;};}
  // niveau de crête ramené à c
  function creste(b,c){let m=1e-9;for(let i=0;i<b.length;i++)m=Math.max(m,Math.abs(b[i]));for(let i=0;i<b.length;i++)b[i]*=c/m;return b;}
  // niveau moyen (efficace) ramené à e : boucles, dosées ensuite par le mélangeur
  function efficace(b,e){let s=0;for(let i=0;i<b.length;i++)s+=b[i]*b[i];const k=e/Math.sqrt(s/b.length+1e-12);for(let i=0;i<b.length;i++)b[i]*=k;return b;}

  /* ── Chocs : contact bref (bruit) puis modes propres de la pièce ── */
  function choc(duree,modes,contact,sourd){return function*(){
    const b=new Float32Array(sec(duree)),h=entre(.95,1.05);
    if(contact)bouffee(b,0,.0004,contact[0],contact[1],300,contact[2]);
    for(const [f,tau,a] of modes)mode(b,0,f*h*entre(.97,1.03),tau*entre(.8,1.2),a*entre(.6,1.2));
    if(sourd)mode(b,0,sourd[0]*entre(.92,1.08),sourd[1],sourd[2]);
    return creste(b,.9);};}
  const enchaine=(duree,fait)=>function*(){const b=new Float32Array(sec(duree));yield* fait(b);return creste(b,.9);};
  // linguet anti-retour qui retombe sur la crémaillère d'un lift : acier épais tenu par la structure, donc très amorti
  const linguet=choc(.3,[[312,.04,.5],[688,.032,.6],[1130,.024,.55],[1815,.017,.45],[2640,.011,.35],[3920,.007,.25],[5230,.005,.15]],[.0025,1.6,7000],[128,.03,.9]);
  // cran d'un cliquet de lapbar : petite pièce, sec et aigu
  const cran=choc(.09,[[1480,.006,.4],[2730,.006,.6],[4150,.004,.5],[6200,.003,.35]],[.0012,1.4,9000],[310,.007,.5]);
  // verrou de lapbar ou butée de portillon : deux contacts rapprochés, pièce creuse
  const verrou=enchaine(.35,function*(b){for(const [t,a] of [[0,1],[entre(.018,.03),.55]]){
    bouffee(b,sec(t),.0005,.004,1.3*a,250,5500);
    for(const [f,tau,x] of [[205,.028,.8],[430,.026,.6],[905,.018,.45],[1620,.012,.3],[2850,.007,.2]])mode(b,sec(t),f*entre(.94,1.06),tau,x*a);}});
  // coque de bateau (résine, creuse) contre le bord du canal
  const coque=choc(.5,[[92,.07,.9],[178,.055,.7],[296,.035,.4],[540,.018,.2]],[.006,.35,1400]);
  // bouton de pupitre : enfoncement puis retour du ressort
  const bouton=enchaine(.2,function*(b){for(const [t,a] of [[0,1],[entre(.07,.1),.45]]){
    bouffee(b,sec(t),.0003,.0014,a,500,8000);for(const [f,tau,x] of [[620,.007,.35],[1850,.005,.4],[3400,.003,.3]])mode(b,sec(t),f*entre(.95,1.05),tau,x*a);}});

  /* ── Excitations de roulement : ce que rencontrent les roues, écrit en mètres et lu à la vitesse du véhicule (les résonances, fixes, sont dans sons.js) ── */
  // long (m) à v0 (m/s) ; pas entre deux aspérités (m) et son écart ; amorti d'un contact (s) ; grain : rugosité continue ; essieux : un choc par essieu (m derrière l'avant)
  const piste=(long,v0,pas,ecart,tau,grain,essieux)=>function*(){
    const b=new Float32Array(sec(long/v0)),E=essieux||[0];let x=0,q=0;
    while(x<long-pas*.4){const a=entre(.35,1);for(const e of E)bouffee(b,sec(((x+e)%long)/v0),.0004,tau*entre(.7,1.3),a*entre(.7,1.15),60,6000);
      x+=pas*(1+entre(-ecart,ecart));if(!(++q%8))yield;}
    const m=lent(b.length,sec(.35));let g=0,crete=0;
    for(let i=0;i<b.length;i+=7)crete=Math.max(crete,Math.abs(b[i]));
    for(let i=0;i<b.length;i++){g+=.5*(alea()*2-1-g);b[i]+=g*grain*crete*(.5+m(i));if(!(i&16383))yield;}
    return efficace(b,.12);};
  const ESSIEUX=[0,1.7,2.6,4.3,5.2,6.9]; // train de trois wagons : assez pour le « tac-tac » d'un joint sans le brouiller

  /* ── Eau ── */
  // eau courante : bulles par grappes sur un léger souffle ; nb bulles par seconde, hauteurs f0…f1, part de souffle entre deux coupures
  const courante=(duree,nb,f0,f1,souffle,fb,fh)=>function*(){
    const n=sec(duree),b=new Float32Array(n),d=lent(n,sec(.4)),d2=lent(n,sec(2.3)),r=yield* rose(n);let lo=0,hi=0;
    const kb=1-Math.exp(-TAU*fb/FE),kh=1-Math.exp(-TAU*fh/FE);
    for(let i=0;i<n;i++){hi+=kh*(r[i]-hi);lo+=kb*(hi-lo);b[i]=(hi-lo)*souffle*(.55+.6*d(i)+.4*d2(i));if(!(i&16383))yield;}
    for(let k=0;k<nb*duree;k++){const i=Math.floor(alea()*n);if(alea()>d(i)*d(i)*1.6+.08)continue;
      bulle(b,i,f0*Math.pow(f1/f0,Math.pow(alea(),1.2)),.035*Math.pow(alea(),2.2)+.004,entre(.1,1.4));if(!(k&31))yield;}
    return efficace(b,.12);};
  // gerbe : choc de la coque, paquet d'eau soulevé, retombée puis gouttes
  const gerbeEau=enchaine(2.8,function*(b){
    bouffee(b,0,.012,.16,1.1,35,190);bouffee(b,0,.018,.13,1,200,3800);yield;bouffee(b,sec(.05),.1,.3,.8,500,5200);yield;
    bouffee(b,sec(.18),.22,.5,.55,1500,8500);yield;bouffee(b,sec(.3),.25,.55,.35,250,1500);yield;
    for(let k=0;k<650;k++){const t=.08-Math.log(1-alea()*.985)*.45;if(t<2.6)bulle(b,sec(t),entre(320,900)*Math.pow(6,alea()*Math.min(1,.4+t*.4)),.06*alea()*alea()*Math.exp(-t*.7)+.003,entre(.2,1.6));if(!(k&31))yield;}
    for(let i=b.length-sec(.3),k=0;i<b.length;i++,k++)b[i]*=1-k/sec(.3);});
  // pluie : souffle d'une multitude de gouttes, gouttes proches distinctes
  const pluie=function*(){
    const n=sec(11),b=new Float32Array(n),m=lent(n,sec(1.7)),r=yield* rose(n);let lo=0;
    for(let i=0;i<n;i++){lo+=.16*(r[i]-lo);b[i]=(r[i]-lo*.8)*.5*(.8+.3*m(i));if(!(i&16383))yield;}
    for(let k=0;k<11*700;k++){mode(b,Math.floor(alea()*n),entre(1400,7000),entre(.0006,.0025),.16*Math.pow(alea(),4)+.01);if(!(k&63))yield;}
    for(let k=0;k<11*30;k++){bulle(b,Math.floor(alea()*n),entre(600,1900),.05*alea()*alea(),entre(.5,2));if(!(k&31))yield;}
    return efficace(b,.12);};
  // tonnerre : la foudre est un long trait tortueux, chaque segment arrive à son heure ; d'abord claquant, puis de plus en plus sourd
  const tonnerre=proche=>enchaine(9,function*(b){
    if(proche)for(let k=0;k<9;k++){bouffee(b,sec(entre(0,.32)),.002,entre(.02,.07),entre(.4,1),120,6500);yield;}
    let t=proche?.1:0;while(t<6.5){const u=t/6.5;bouffee(b,sec(t),entre(.02,.14)*(1+u*2),entre(.18,.6),entre(.3,1)*Math.pow(1-u,1.3)*(proche?1.9:1.5),18,entre(70,proche?420:240)*(1-.6*u));t+=entre(.05,.3)*(1+u);yield;}
    for(let i=0;i<b.length;i++)b[i]=Math.tanh(b[i]*1.6);
    for(let i=b.length-sec(1.2),k=0;i<b.length;i++,k++)b[i]*=1-k/sec(1.2);});

  /* ── Voix ── */
  const VOYELLES=[[730,1200,2500],[570,900,2450],[400,2050,2650],[300,2250,3000],[320,800,2250],[500,1750,2500],[440,1000,2400]];
  // murmure d'un groupe : n personnes qui parlent chacune à son rythme ; aucun mot, seulement syllabes, accents et silences
  const murmure=(duree,n,loin)=>function*(){
    const N=sec(duree),b=new Float32Array(N);
    for(let p=0;p<n;p++){
      const type=alea(),f0=type<.42?entre(98,135):type<.85?entre(175,235):entre(260,330),taille=type<.42?1:type<.85?1.14:1.28,niveau=entre(.35,1)*(alea()<.25?1.5:1),debit=entre(.75,1.3),coupe=1-Math.exp(-TAU*entre(loin?900:1600,loin?1800:3600)/FE);
      let t=entre(0,2),V=parmi(VOYELLES),ph=0,lp=0,fr=0;const z=[0,0,0,0,0,0];
      while(t<duree-.4){const syl=Math.floor(entre(3,13)),ton=f0*entre(.9,1.15);
        for(let s=0;s<syl&&t<duree-.4;s++){const W=parmi(VOYELLES),d=entre(.11,.24)/debit*(s===syl-1?1.5:1),m=sec(d),i0=sec(t),accent=alea()<.25?1.18:1,fin=ton*accent*(1.08-.22*s/syl),chuinte=alea()<.35;
          let c=[];for(let i=0;i<m;i++){const u=i/m;
            if(!(i&63)){const g=Math.min(1,u*3);c=[0,1,2].map(k=>{const f=(V[k]+(W[k]-V[k])*g)*taille,r=Math.exp(-Math.PI*(60+f*.05)/FE),w=TAU*f/FE;return [2*r*Math.cos(w),-r*r,(1-r)*2*Math.sin(w)*[1,.9,.7][k]*(k&1?-1:1)];});}
            ph+=fin*(1+.03*Math.sin(u*Math.PI))/FE;if(ph>=1)ph-=1;
            const glotte=ph<.55?Math.sin(Math.PI*ph/.55)*Math.sin(2*Math.PI*ph/.55)*1.4:0; // débit d'air dérivé, corde vocale refermée ensuite
            const e=Math.pow(Math.sin(Math.PI*Math.min(1,u*1.02)),.6),x=(glotte+(alea()-.5)*.08)*e;let y=0;
            for(let k=0;k<3;k++){const q=c[k][0]*z[k*2]+c[k][1]*z[k*2+1]+c[k][2]*x*8;z[k*2+1]=z[k*2];z[k*2]=q;y+=q;}
            if(chuinte&&u<.35){const w=alea()*2-1;y+=(w-fr)*.16*Math.sin(Math.PI*u/.35);fr=w;}
            lp+=coupe*(y-lp);b[(i0+i)%N]+=lp*niveau;}
          V=W;t+=d*entre(.9,1.05);yield;}
        t+=alea()<.3?entre(1.2,3.5):entre(.25,.9);}
    }
    return efficace(b,.12);};
  // cri de montagnes russes : voix poussée (harmoniques presque égales), montée brusque, tenue rauque et instable, chute ; g : 'f', 'e' (enfant) ou 'h' ; ouh : « wouh » arrondi
  const cri=(g,ouh)=>function*(){
    const T=entre(1.1,2.3),n=sec(T),b=new Float32Array(n),f0=g==='h'?entre(330,470):g==='e'?entre(820,1050):entre(620,860),ech=g==='h'?1:g==='e'?1.25:1.14;
    const F=ouh?[[380,850,2500,3500],[640,1100,2700,3700]]:[[820,1350,2850,3900],[950,1500,3000,4100]],BL=[110,130,190,260],AF=[1,.8,.5,.3];
    const derive=lent(n,sec(.13)),rauque=entre(45,95),dr=entre(.12,.38),vib=entre(4.5,7),att=entre(.04,.1),haut=entre(.12,.3),chute=entre(.18,.38),H=Math.min(28,Math.floor(9500/(f0*1.1))),A=new Float32Array(H+1);
    let ph=0,pr=0,bl=0;
    for(let i=0;i<n;i++){const t=i/FE,u=t/T,m=Math.min(1,t/haut),c=Math.max(0,(u-(1-chute))/chute);
      const f=f0*(ouh?.62+.42*Math.sin(Math.PI*Math.min(1,u*1.25)*.8):.72+.28*m*(2-m))*(1-.3*c*c)*(1+.05*(derive(i)-.5)+.012*Math.sin(TAU*vib*t));
      if(!(i&127)){const k=ouh?Math.min(1,u*2):m;let s=0;for(let h=1;h<=H;h++){let a=0;for(let q=0;q<4;q++){const c0=(F[0][q]+(F[1][q]-F[0][q])*k)*ech,x=(h*f-c0)/BL[q];a+=AF[q]/(1+x*x*.35);}A[h]=a/Math.pow(h,ouh?1:.55);if(h*f>10000)A[h]=0;s+=A[h];}for(let h=1;h<=H;h++)A[h]/=s;}
      if(!(i&1023))yield;
      ph+=TAU*f/FE;pr+=TAU*rauque*(1+.4*derive(i))/FE;let y=0;const c1=2*Math.cos(ph);let s1=Math.sin(ph),s0=0;for(let h=1;h<=H;h++){y+=A[h]*s1;const s2=c1*s1-s0;s0=s1;s1=s2;}
      const w=alea()*2-1;bl+=.4*(w-bl);
      b[i]=(y*(1-dr*(.5+.5*Math.sin(pr)))+((w-bl)*.1+bl*.12)*(.4+.6*u))*Math.min(1,t/att)*Math.min(1,(T-t)/(chute*T*.8))*(.8+.35*derive((i*3)%n));}
    return efficace(b,.16);};

  /* ── Oiseaux communs des parcs : notes sifflées [début s, durée s, hauteur au début, au milieu, à la fin (Hz), force] ── */
  const siffle=(duree,notes,souffle)=>enchaine(duree,function*(b){for(const [t,d,fa,fm,fb,a] of notes()){const n=sec(d),i0=sec(t);let ph=0;
    for(let i=0;i<n&&i0+i<b.length;i++){const u=i/n,f=u<.5?fa+(fm-fa)*u*2:fm+(fb-fm)*(u*2-1);ph+=TAU*f/FE;const e=Math.pow(Math.sin(Math.PI*Math.pow(u,.7)),1.3)*a;b[i0+i]+=(Math.sin(ph)+.08*Math.sin(2*ph)+(souffle||0)*(alea()-.5))*e;}yield;}});
  const merle=siffle(2.4,()=>{const L=[];let t=.02;for(let k=0,n=Math.floor(entre(5,8));k<n;k++){const d=entre(.09,.24),f=entre(1700,2700);L.push([t,d,f*entre(.9,1.1),f,f*entre(.82,1.15),entre(.6,1)]);t+=d*entre(.9,1.4);}
    for(let k=0;k<6;k++){const f=entre(3600,6200);L.push([t,.035,f,f*1.2,f*.8,entre(.1,.25)]);t+=entre(.035,.06);}return L;});
  const mesange=siffle(2,()=>{const L=[],f=entre(3900,4400),n=Math.floor(entre(3,6));for(let k=0;k<n;k++)L.push([k*.34,.1,f,f*1.02,f*.98,.9],[k*.34+.14,.13,f*.76,f*.77,f*.75,1]);return L;});
  const moineau=siffle(2.2,()=>{const L=[];let t=.01;while(t<1.9){const f=entre(3000,3900);L.push([t,entre(.05,.085),f*.85,f*1.35,f*.95,entre(.4,1)]);t+=entre(.16,.42);}return L;});
  const ramier=siffle(3.2,()=>[[0,.32,455,470,450,.6],[.42,.62,470,500,470,1],[1.12,.48,460,470,445,.8],[1.85,.3,455,465,450,.6],[2.25,.34,455,462,440,.55]].map(([t,d,a,m,z,g])=>[t,d,a,m,z,g]),.12);

  const liste={
    rose:function*(){return efficace(yield* rose(sec(9)),.12);},
    joints:essieux=>piste(240,10,11,.25,.0016,.05,essieux)(), traverses:essieux=>piste(190,10,1,.12,.0022,.09,essieux)(),
    maillons:piste(31,2.5,.13,.18,.0012,.05,[0,.03]), rouleaux:piste(17,1.4,.24,.12,.009,.12), lattes:piste(17,1.4,.3,.05,.003,.05,[0,.05]),
    ruisseau:courante(13,260,380,2400,.06,180,1400), torrent:courante(11,450,160,1500,.5,120,4200),
    pluie, foule:murmure(15,13,true), groupe:murmure(13,5,false)
  };
  // variantes d'un même son : jamais deux fois de suite le même échantillon (sons.js joue)
  const variantes={linguet:[linguet,6],cran:[cran,5],verrou:[verrou,4],coque:[coque,4],bouton:[bouton,3],gerbe:[gerbeEau,3],moineau:[moineau,3],merle:[merle,3],mesange:[mesange,2],ramier:[ramier,1]};
  for(const k in variantes)for(let i=0;i<variantes[k][1];i++)liste[k+i]=variantes[k][0];
  liste.tonnerre0=tonnerre(true);liste.tonnerre1=tonnerre(false);
  ['f','e','f','h','f','e'].forEach((g,i)=>{liste['cri'+i]=cri(g);});['h','f'].forEach((g,i)=>{liste['cri'+(6+i)]=cri(g,true);});
  const nombre=Object.assign(Object.fromEntries(Object.entries(variantes).map(([k,v])=>[k,v[1]])),{tonnerre:2,cri:8});
  return {FE,ESSIEUX,liste,nombre,graine:v=>{graine=v;}};
}
const MATIERES_SON=fabriqueMatieres();
