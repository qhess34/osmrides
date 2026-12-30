'use strict';
/* Champs de l'éditeur communs à tous les types (propriétaire, 29/12 : « le principe d'avoir un moteur c'est de mutualiser ») : curseur borné à pas fixe, liste, texte, couleur, chacun avec sa valeur d'origine et
   son bouton « Origine ». Une couche décrit un champ, T2ZChamps l'affiche et l'écrit dans GAME.site.
     const C = T2ZChamps(() => X);  C.champ({p: ['water', 'boats'], l: 'Nombre de bateaux', t: 'int', lim: [1, 40]})  puis  C.lier(élément)
   Champ : p chemin dans SITE ; l libellé ; t 'num' | 'int' | 'enum' | 'enumn' | 'bool' | 'txt' ; st pas ; lim [min, max] ; u unité ; o [[valeur, libellé]…] ; d défaut du moteur, dv() le même calculé ;
   v valeur affichée si le moteur la déduit ; orig texte de l'origine quand SITE n'en donne pas, ou donne un objet ; id de l'élément ; libre : la couche écrit elle-même la valeur (id obligatoire). */
window.T2ZChamps = donneX => {
  const X = () => donneX(), S = window.T2ZSchema, esc = s => X().esc(s), pth = (o, p) => X().pth(o, p), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), GMS = () => X().GM().site || {}, SB = () => X().E('SITE_BASE');
  const frn = v => String(+(+v).toFixed(6)).replace('.', ','), hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgbHex = a => '#' + a.map(c => ('0' + clamp(Math.round(c), 0, 255).toString(16)).slice(-2)).join('');
  const origine = t => `<span class="orig" title="Valeur d'origine de SITE">origine : ${esc(t)}</span>`, retour = (key, mod) => `<button data-rev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button>`;
  // liste de choix : libellé au-dessus, liste sur toute la largeur (libellés longs lisibles), origine et bouton « Origine » dessous (même mise en page que les curseurs)
  const liste = (l, sel, og, rv, mod) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>${l}</span></div>${sel.replace('<select ', '<select style="width:100%;min-height:32px" ')}`
    + `<div class="row" style="margin-top:2px;align-items:center">${og.replace('class="orig"', 'class="orig" style="flex:1"')}${rv}</div></div>`;
  function champ(f) {
    const p = f.p, key = p.join('.'), ov = pth(GMS(), p), base = pth(SB(), p), mod = ov !== undefined, id = f.id ? ` id="${f.id}"` : '', lien = f.libre ? '' : ` data-p="${key}"`;
    let eff = f.v !== undefined ? f.v : mod ? ov : base !== undefined ? base : f.d; if (eff == null && f.dv) eff = f.dv();
    const o = base !== undefined && !(f.orig != null && base && typeof base === 'object') ? base : f.orig != null ? f.orig : f.d != null ? f.d + ' (défaut du moteur)' : '', nom = f.o && f.o.find(q => String(q[0]) === String(o));
    const og = origine(nom ? nom[1] : typeof o === 'object' ? JSON.stringify(o) : o), rv = retour(key, mod);
    if (f.t === 'num' || f.t === 'int') { // curseur borné à pas fixe (propriétaire : WYSIWYG, aucune valeur à saisir) ; valeur affichée à côté du libellé
      const [min, max] = f.lim || [], v = eff == null ? min : eff;
      return `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>${f.l}</span> : <b data-pv="${key}">${frn(v)}${f.u || ''}</b></div>`
        + `<input${id}${lien} data-t="${f.t}" data-u="${f.u || ''}" type="range" min="${min}" max="${max}" step="${f.st || 1}" value="${clamp(v, min, max)}" aria-label="${f.l}" style="width:100%">`
        + `<div class="row" style="margin-top:2px;align-items:center">${og.replace('class="orig"', 'class="orig" style="flex:1"')}${rv}</div></div>`; }
    if (f.t === 'enum' || f.t === 'enumn') return liste(f.l, `<select${id}${lien} data-t="${f.t}">${f.o.map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(eff) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`, og, rv, mod);
    const ctl = f.t === 'bool' ? `<input${id}${lien} data-t="bool" type="checkbox"${eff ? ' checked' : ''}>` : `<input${id}${lien} data-t="txt" type="text" maxlength="${S.SL.txt}" value="${esc(eff == null ? '' : eff)}" style="width:100%">`;
    return `<div class="fld${mod ? ' mod' : ''}"><span>${f.l}</span>${ctl}${og}${rv}</div>`;
  }
  function couleur(p, l, cur, rgb) { // rgb : couleur écrite [r, v, b]
    const key = p.join('.'), base = pth(SB(), p), mod = pth(GMS(), p) !== undefined;
    return `<div class="fld${mod ? ' mod' : ''}"><span>${l}</span><input data-p="${key}" data-t="${rgb ? 'rgb' : 'col'}" type="color" value="${rgb ? rgbHex(cur) : cur}"><span class="orig">origine : ${base === undefined ? 'défaut du type' : esc(rgb ? rgbHex(base) : base)}</span>${retour(key, mod)}</div>`;
  }
  function lier(B) { // écrit GAME.site au changement ; « Origine » retire le réglage
    for (const el of B.querySelectorAll('[data-p]')) {
      if (el.type === 'range') { const lab = B.querySelector(`[data-pv="${el.dataset.p}"]`); el.addEventListener('input', () => { if (lab) lab.textContent = frn(+el.value) + (el.dataset.u || ''); }); }
      el.addEventListener('change', () => { const t = el.dataset.t; let v = el.value;
        if (t === 'bool') v = el.checked; else if (t === 'enumn') v = +v;
        if (t === 'num' || t === 'int') { if (v === '' || !isFinite(+v)) return; v = t === 'int' ? Math.round(+v) : +(+v).toFixed(6); } else if (t === 'rgb') v = hexRgb(v);
        X().setSite(el.dataset.p.split('.'), v); }); }
    for (const el of B.querySelectorAll('[data-rev]')) el.onclick = () => X().siteChange(s => X().delSite(s, el.dataset.rev.split('.')));
  }
  return { champ, liste, couleur, lier, frn };
};
