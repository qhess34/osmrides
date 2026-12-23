'use strict';
/* « Essayer l'attraction » (section Fichier) : le brouillon est chargé dans un second jeu, caché, que la couche du type fait tourner seul (essaiPas, engine/<type>/essai.js) ;
   la carte et la partie affichées ne sont pas touchées. Le résultat reste affiché tant que les réglages ne changent pas. */
let essai = null; // { cle, encours, pct, res, erreurs }
const essaiCle = () => site + JSON.stringify(draft());
function essaiHTML() {
  let ok = false; try { ok = E("typeof essaiPas==='function'"); } catch (e) { }
  if (!ok) return '';
  const E_ = essai && essai.cle === essaiCle() ? essai : null, liste = (t, c, L) => L && L.length ? `<div class="${c}"><b>${t}</b><br>${L.map(esc).join('<br>')}</div>` : '';
  if (essai && essai.encours) return `<div class="row"><button id="bEssai" disabled>Essai en cours… ${essai.pct} %</button></div>`;
  const r = E_ && E_.res;
  return `<div class="row"><button id="bEssai">${r ? 'Essayer à nouveau' : 'Essayer l\'attraction'}</button></div>` + (!r ? '<div>L\'attraction tourne seule, visiteurs compris, et dit ce qui bloque.</div>' :
    (r.ok ? '<div class="essai-ok">L\'attraction fonctionne.</div>' : '') + liste('Ce qui bloque', 'err', r.bloque) + liste('Essai', '', r.faits) + liste('À vérifier', 'warn', r.verifier));
}
function essaiLie() { const b = $('bEssai'); if (b) b.onclick = essayer; }
async function essayer() {
  if (essai && essai.encours) return;
  const cle = essaiCle(), f = document.createElement('iframe'), erreurs = [];
  essai = { cle, encours: true, pct: 0 }; etat();
  f.name = 't2z-draft:' + JSON.stringify(draft()); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:700px;border:0';
  f.src = jeuUrl(site) + '&essai=1'; document.body.appendChild(f);
  const pause = ms => new Promise(r => setTimeout(r, ms));
  try {
    const w = f.contentWindow; let n = 0;
    for (; n < 600; n++) { await pause(100); let pret = false; try { pret = f.contentWindow.eval("typeof essaiPas==='function'&&document.readyState==='complete'&&!!window.G&&typeof step==='function'"); } catch (e) { } if (pret) break; }
    if (n >= 600) throw new Error('le jeu ne s\'est pas chargé');
    f.contentWindow.addEventListener('error', e => erreurs.push(String(e.message)));
    await pause(500);
    for (;;) {
      const r = JSON.parse(f.contentWindow.eval('JSON.stringify(essaiPas(400))'));
      if (r.fini) { if (erreurs.length) { r.ok = false; r.bloque.push('Erreur du jeu : ' + erreurs[0]); } essai = { cle, res: r }; break; }
      const pct = Math.round(100 * r.t / r.max); if (pct !== essai.pct) { essai.pct = pct; const b = $('bEssai'); if (b) b.textContent = 'Essai en cours… ' + pct + ' %'; }
      await pause(0);
    }
  } catch (e) { essai = { cle, res: { ok: false, bloque: ['Essai impossible : ' + String(e.message || e).slice(0, 200)], faits: [], verifier: [] } }; }
  f.remove(); etat();
}
