'use strict';
/* Version affichée en bas du menu de droite (propriétaire, 31/12) : celle de la première note de docs/versions.md ; moteur chargé en ligne : celle de son adresse. */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
require('./lib.js').essai('version', async ({ ouvrir, ok }) => {
  const note = (/^- \*\*(\d+\.\d+\.\d+)/m.exec(fs.readFileSync(path.join(R, 'docs', 'versions.md'), 'utf8').split('## Notes de version')[1]) || [])[1];
  const t = await (await ouvrir({})).evaluate(() => [$('side').lastElementChild.id, $('versionMoteur').textContent]);
  ok('bas du menu de droite : version de la dernière note', t[0] === 'versionMoteur' && t[1] === 'Version ' + note + ' (locale)', [t, note]);
  const l = /osmrides@([^/]+)\//.exec('https://cdn.jsdelivr.net/gh/qhess34/osmrides@0.32.0/engine/'); ok('adresse en ligne : version lue', l && l[1] === '0.32.0', l);
});
