// Micro-test : météo extraite dans engine/noyau/meteo.js (METEO, docs/ref/lieu-complet.md étape 2) : pour une même graine, mêmes suites qu'avant l'extraction.
// Référence = copie de updateWeather du moteur 0.20.0 (noyau/partie.js), sans journal ni son. Comparés pas à pas (type, t, next, over, éclair) sur 3 graines et 60 000 pas de 0,05 s :
// METEO.pas seul (comme la page du lieu), puis updateWeather du moteur (carrière) avec Math.random remplacé par le même générateur ; départ METEO.neuve() = ancien rnd(260, 420).
require('./lib.js').essai('meteo-identique', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { mode: 'career' });
  const r = await page.evaluate(() => {
    const graine = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; // générateur congruentiel : même suite pour une même graine
    const ancien = (w, dt, R, F) => { const rnd = (a, b) => a + R() * (b - a); // updateWeather 0.20.0 (hors bac à sable), journal et son retirés
      if (w.type === 'clear') { w.next -= dt; if (w.next <= 0) { if (R() < .5) { w.type = 'warn'; w.t = 30; } else { w.type = 'rain'; w.t = rnd(100, 170); } } }
      else { w.t -= dt; if (w.t <= 0) { if (w.type === 'warn') { w.type = 'storm'; w.t = rnd(60, 90); } else { if (w.type === 'storm') w.over = 60; w.type = 'clear'; w.next = rnd(280, 520); } } }
      if (w.over > 0) w.over = w.type === 'clear' ? w.over - dt : 0;
      F.f = Math.max(0, F.f - dt * 3); if (w.type === 'storm' && R() < dt * .3) F.f = 1; };
    const trace = (w, f) => w.type + '|' + w.t.toFixed(9) + '|' + w.next.toFixed(9) + '|' + (w.over || 0).toFixed(9) + '|' + f;
    const N = 60000, dt = .05, res = { pas: [], moteur: [], types: {}, neuve: [] };
    sfx.thunder = () => { }; strike = () => { }; G.sandbox = false; const ran = Math.random;
    for (const g of [1, 42, 20261214]) {
      // départ : ancien rnd(260, 420) contre METEO.neuve()
      let R = graine(g); const a0 = { type: 'clear', t: 0, next: 260 + R() * (420 - 260) }; R = graine(g); const n0 = METEO.neuve(R); res.neuve.push(a0.next === n0.next && n0.type === 'clear' && n0.t === 0);
      // METEO.pas seul (page du lieu), même générateur ; tirage de l'éclair fait à côté, comme updateWeather
      let Ra = graine(g), Rb = graine(g), wa = { type: 'clear', t: 0, next: 20 }, wb = { type: 'clear', t: 0, next: 20 }, Fa = { f: 0 }, Fb = { f: 0 }, d1 = -1;
      for (let i = 0; i < N && d1 < 0; i++) { ancien(wa, dt, Ra, Fa); METEO.pas(wb, dt, Rb); Fb.f = Math.max(0, Fb.f - dt * 3); if (wb.type === 'storm' && Rb() < dt * .3) Fb.f = 1;
        res.types[wa.type] = (res.types[wa.type] || 0) + 1; if (trace(wa, Fa.f) !== trace(wb, Fb.f)) d1 = i; }
      res.pas.push(d1);
      // updateWeather du moteur, Math.random = le même générateur
      Ra = graine(g); wa = { type: 'clear', t: 0, next: 20 }; Fa = { f: 0 }; Math.random = graine(g); Object.assign(G.wx, { type: 'clear', t: 0, next: 20, over: 0 }); G.flash = 0; let d2 = -1;
      for (let i = 0; i < N && d2 < 0; i++) { ancien(wa, dt, Ra, Fa); updateWeather(dt); if (trace(wa, Fa.f) !== trace(G.wx, G.flash)) d2 = i; }
      Math.random = ran; res.moteur.push(d2);
    }
    return res;
  });
  ok('départ : METEO.neuve() = ancien tirage rnd(260, 420), 3 graines', r.neuve.every(Boolean), r.neuve);
  ok('les quatre temps sont parcourus (beau, pluie, orage en approche, orage)', ['clear', 'rain', 'warn', 'storm'].every(t => r.types[t] > 0), r.types);
  ok('METEO.pas : mêmes suites que l\'ancienne météo, 3 graines × 60 000 pas', r.pas.every(d => d === -1), r.pas);
  ok('updateWeather du moteur : mêmes suites qu\'avant (éclairs compris), 3 graines × 60 000 pas', r.moteur.every(d => d === -1), r.moteur);
  await page.close();
});
