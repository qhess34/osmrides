'use strict';
/* Boutons tournants du pupitre (propriétaire, 24/12) : la manette pivote au clic, pour chaque type de jeu. Le banc n'a pas le style des jeux : la règle `button.sel` de leur page est reprise ici. */
const path = require('path'), fs = require('fs'), os = require('os');
const { essai } = require('./lib.js'), { ecrireEau } = require('./eau.js');
const STYLE = 'button.sel i{display:block;transform:rotate(-42deg)}button.sel.manu i{transform:rotate(42deg)}';
essai('boutons-tournants', async ({ ouvrir, ok, navigateur, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tournants-'));
  const eau = async (nom, water) => {
    const site = ecrireEau(path.join(tmp, nom), { water }), p = await navigateur().newPage({ viewport: { width: 1000, height: 700 } });
    p.on('pageerror', e => erreurs.push(String(e.message).slice(0, 200)));
    await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=sandbox');
    await p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
    return p;
  };
  const angles = async (p, id) => { // au départ, après un clic, après deux
    await p.addStyleTag({ content: STYLE });
    return p.evaluate(id => {
      const b = document.getElementById(id), a = () => { ui(); const m = new DOMMatrix(getComputedStyle(b.querySelector('i')).transform); return Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI); };
      const r = [a()]; b.click(); r.push(a()); b.click(); r.push(a()); return r;
    }, id);
  };
  const tourne = r => r.join() === '-42,42,-42';
  try {
    const c = await ouvrir({});
    for (const [id, nom] of [['bAuto', 'Auto · Manuel'], ['bByp', 'Validation Normale · By-pass']]) { const r = await angles(c, id); ok('montagnes russes : ' + nom, tourne(r), r); }
    for (const [nom, water] of [['gare en marche', {}], ['gare à portillons', { station: 'arret' }], ['gare à opérateur', { station: 'operateur' }]]) {
      const p = await eau(nom.replace(/\W/g, '-'), water), r = await angles(p, 'bAuto'); await p.close(); ok('bateaux, ' + nom + ' : Auto · Manuel', tourne(r), r);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
