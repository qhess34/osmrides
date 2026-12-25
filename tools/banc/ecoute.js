'use strict';
/* Rendu du son du jeu sans haut-parleur (docs/ref/sons.md, « Mesurer ») : le contexte audio de la page est remplacé par un OfflineAudioContext, le jeu avance de 50 ms en 50 ms pendant le rendu,
   minuteries comprises, et le hasard est fixé. Sert au micro-test « sons » et au fichier d'écoute (avant / après : variable MOTEUR de lib.js).
     await prepare(page)            une fois, avant les rendus : arrête la boucle du jeu, installe window.rendu
     await rendre(page, duree, f, arg)   f(t, k, arg) est exécutée dans la page tous les 50 ms ; rend [gauche, droite] en Float32Array à 44100 Hz
   Un rendu par page (le contexte est créé une seule fois par le moteur). */
const FE = 44100;
async function prepare(page) {
  await page.evaluate(FE => {
    window.requestAnimationFrame = () => 0;
    const vrai = window.setTimeout.bind(window); let g = 1; Math.random = () => (g = (g * 16807) % 2147483647) / 2147483647; window.semer = n => { g = n; };
    window.rendu = async (duree, texte, arg) => {
      const f = new Function('return ' + texte)(), o = new OfflineAudioContext(2, Math.round(FE * duree), FE), reprend = o.resume.bind(o), pause = o.suspend.bind(o), minuteries = [];
      o.resume = () => Promise.resolve(); o.suspend = () => { window.suspendu = (window.suspendu || 0) + 1; return Promise.resolve(); };
      Object.defineProperty(o, 'state', { value: 'running' }); // comme un vrai contexte pendant le jeu
      let t = 0; window.AudioContext = function () { return o; };
      semer(12345); act('mute'); // crée le contexte
      if (sfx.pret) while (sfx.pret() < 1) await new Promise(r => vrai(r, 30));
      window.setTimeout = (h, ms) => { minuteries.push([t + (ms || 0) / 1000, h]); return 0; };
      const pas = k => { for (let i = minuteries.length - 1; i >= 0; i--) if (minuteries[i][0] <= t) minuteries.splice(i, 1)[0][1](); f(t, k, arg); };
      for (let k = 1; k * .05 < duree; k++) pause(k * .05).then(() => { t = k * .05; try { pas(k); } catch (e) { window.erreurSon = String(e.stack || e); } reprend(); });
      pas(0); const b = await o.startRendering(); if (window.erreurSon) throw new Error(window.erreurSon);
      const texte64 = c => { const u = new Uint8Array(b.getChannelData(c).buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return [texte64(0), texte64(1)];
    };
  }, FE);
}
async function rendre(page, duree, f, arg) {
  const r = await page.evaluate(([d, t, a]) => window.rendu(d, t, a), [duree, f.toString(), arg]);
  return r.map(s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); });
}
// mesures : niveau efficace et crête entre deux instants (s)
const efficace = (x, a = 0, b = x.length / FE) => { let s = 0; const i0 = Math.round(a * FE), i1 = Math.min(x.length, Math.round(b * FE)); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, i1 - i0)); };
const crete = (x, a = 0, b = x.length / FE) => { let m = 0; for (let i = Math.round(a * FE), n = Math.min(x.length, Math.round(b * FE)); i < n; i++) m = Math.max(m, Math.abs(x[i])); return m; };
// part de l'énergie au-dessus de f Hz (passe-haut du premier ordre) : « clair » ou « sourd »
const aigus = (x, f, a, b) => { const y = new Float32Array(x.length), k = 1 - Math.exp(-2 * Math.PI * f / FE); let l = 0; for (let i = 0; i < x.length; i++) { l += k * (x[i] - l); y[i] = x[i] - l; } return efficace(y, a, b) / (efficace(x, a, b) + 1e-12); };
module.exports = { FE, prepare, rendre, efficace, crete, aigus };
