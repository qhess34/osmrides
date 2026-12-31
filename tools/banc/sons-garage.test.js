'use strict';
/* Bruits de frein des manœuvres de garage (propriétaire, 31/12 : « bruit de frein qui n'est pas quand on envoie un train du garage ») : le frein automatique d'une voie se desserre quand le train part et se
   serre quand il s'arrête, une seule fois, là où il est ; sur le rail d'un pont, c'est la zone du rail qui se fait entendre (jamais deux fois). Rien tant que le train ne bouge pas. On compte les appels (sfx). */
const prepare = page => page.evaluate(() => { act('speed', 1); cam.s = .3; window.J = [];
  for (const k of ['brakeOn', 'brakeOff']) { const f = sfx[k]; sfx[k] = (x, z) => { J.push([k, x, z]); return f(x, z); }; }
  window.va = s => { for (let i = 0; i < s * 20; i++) { step(.05); render(.05); } };
  window.pres = (q, t) => { const p = carFrame(t, NCARS >> 1, mkF()).p; return Math.hypot(q[1] - p.x, q[2] - p.z); };
  window.ici = t => J.filter(q => pres(q, t) < 6).map(q => q[0]).join(); }); // freins entendus à la place du train
require('./lib.js').essai('sons-garage', async ({ ouvrir, ok }) => {
  // aiguillage en gare : sortie, arrêt d'urgence au milieu, reprise, arrivée à quai ; puis retour au garage
  let p = await ouvrir({}, { width: 320, height: 240 }); await prepare(p);
  const a = await p.evaluate(() => { const [q, t] = trains, r = {}, pas = f => { J.length = 0; f(); return ici(t); }, jusqua = f => { for (let i = 0; i < 60 && !f(); i++) va(.5); };
    q.st = 'run'; q.s = S_LIFT0 - 1; G.liftBroken = true; q.v = 0; r.pos = demande(() => yardPos(1)); va(6); // l'autre train est retenu loin de la gare
    J.length = 0; va(2); r.repos = J.length; r.cmd = demande(() => laneDispatch(0)); r.depart = pas(() => va(.5)); 
    r.au = pas(() => { G.estop = true; va(.5); }); r.reprise = pas(() => { G.estop = false; va(.5); }); r.quai = pas(() => jusqua(() => t.st === 'station')); r.st = t.st;
    r.cmd2 = demande(() => laneDispatch(0)); r.retour = pas(() => va(.5)); r.bout = pas(() => jusqua(() => !t.mv)); r.fin = [t.st, t.mv]; return r; });
  ok('train garé, immobile : aucun bruit', a.pos === true && !a.repos, a);
  ok('sortie du garage : un desserrage au départ, à la place du train', a.cmd === true && a.depart === 'brakeOff', a);
  ok('arrêt d\'urgence en manœuvre : serrage ; reprise : desserrage', /brakeOn/.test(a.au) && /brakeOff/.test(a.reprise), a);
  ok('arrivée à quai : un serrage', a.st === 'station' && a.quai === 'brakeOn', a);
  ok('retour au garage : desserrage au départ du quai, serrage en bout de voie', a.cmd2 === true && a.retour === 'brakeOff' && a.bout === 'brakeOn' && a.fin[0] === 'garage' && !a.fin[1], a);
  await p.close();
  // pont transbordeur, un rail puis deux : la voie desserre, le rail du pont serre ; entrée dans une voie : l'inverse
  for (const pont of [true, 'deux']) {
    p = await ouvrir({ pont }, { width: 320, height: 240 }); await prepare(p);
    const b = await p.evaluate(() => { const t = trains.find(o => o.st === 'garage'), j = t.lane, r = {}; if (G.dev.pos !== j + 1) r.pos = demande(() => yardPos(j + 1)); va(20);
      J.length = 0; r.cmd = demande(() => laneDispatch(j)); va(.5); r.depart = ici(t); J.length = 0; va(25); r.porte = [t.st, t.lane, t.mv]; r.arret = ici(t);
      J.length = 0; r.cmd2 = demande(() => laneDispatch(j)); va(.5); r.entre = ici(t); J.length = 0; va(25); r.fond = ici(t); r.fin = [t.st, t.lane, t.mv]; return r; });
    ok('pont (' + (pont === true ? 'un rail' : 'deux rails') + ') : desserrage en quittant la voie, serrage sur le rail du pont', b.cmd === true && b.depart === 'brakeOff' && b.porte[1] === -1 && /brakeOn$/.test(b.arret), b);
    ok('pont (' + (pont === true ? 'un rail' : 'deux rails') + ') : retour dans la voie, desserrage puis serrage en bout de voie', b.cmd2 === true && b.entre === 'brakeOff' && b.fond === 'brakeOn' && b.fin[1] >= 0 && !b.fin[2], b);
    await p.close();
  }
});
