'use strict';
/* MODÈLE pour un dépôt de jeu (comme tools/jeu/compose.yaml) : écran de choix générique lu dans le catalogue lieux/index.js (données seules, écrit par l'éditeur, écran « Jeu ».
   Décision du propriétaire 04/12 : UN SEUL écran de choix à plusieurs lieux : type (sauté s'il n'y en a qu'un) -> lieu (sauté s'il n'y en a qu'un) -> attraction ; aucun lieu.js chargé ici
   (une seule `const LIEU` par page : jeu.html ne charge que celui du lieu choisi, par ?type=&lieu=). Format du catalogue : docs/ref/editeur-general.md.
     const TYPES = [{id, nom}];
     const LIEUX = [{type, id, nom, elements: [{id, nom, rel?, resume?, img?}]}];   // ordre = ordre du menu ; nom = name de la relation OSM rel ; img = vignette img/….jpg
   Usage dans index.html du jeu : <script src="lieux/index.js"></script><script src="choix.js"></script> puis
     const ch = choixJeu({ boite: document.getElementById('els'), titre: document.getElementById('pickTitre'), mode: () => mode });
     ch.dessiner();          // à rappeler quand le mode change ; ch.retour() : remonte d'un niveau (renvoie false au premier niveau)
   Rien de propre à un lieu ni à une attraction ; la clé de sauvegarde est celle du moteur (engine/noyau/sauvegarde.js : t2z.save.<type>.<lieu>.<el>.<mode>). */
function choixJeu(o) {
  const lieuxDe = t => LIEUX.filter(l => l.type === t), cle = (t, l, el, m) => 't2z.save.' + t + '.' + l + '.' + el + '.' + m;
  let selT = TYPES.length === 1 ? TYPES[0].id : '', selL = selT && lieuxDe(selT).length === 1 ? lieuxDe(selT)[0].id : '';
  const fmt = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m) % 60).padStart(2, '0'); // heure de jeu (G.time, en minutes)
  const tuile = (nom, resume, img, href, clic) => { const a = document.createElement('a'); a.className = 'tile card'; a.href = href;
    if (img) { const i = document.createElement('img'); i.src = img; i.width = 630; i.height = 360; i.alt = nom; i.loading = 'lazy'; a.appendChild(i); }
    const h = document.createElement('h3'); h.textContent = nom; a.appendChild(h);
    if (resume) { const p = document.createElement('p'); p.textContent = resume; a.appendChild(p); }
    if (clic) a.onclick = e => { e.preventDefault(); clic(); }; o.boite.appendChild(a); return a; };
  function dessiner() {
    o.boite.textContent = ''; const mode = o.mode ? o.mode() : 'career';
    if (o.titre) o.titre.textContent = !selT ? 'Choisir un type' : !selL ? 'Choisir un lieu' : 'Choisir une attraction';
    if (!selT) return TYPES.forEach(t => tuile(t.nom, '', '', '#', () => { selT = t.id; const ls = lieuxDe(selT); selL = ls.length === 1 ? ls[0].id : ''; dessiner(); }));
    if (!selL) return lieuxDe(selT).forEach(l => tuile(l.nom, l.elements.length + ' attraction(s)', '', '#', () => { selL = l.id; dessiner(); }));
    const L = lieuxDe(selT).find(l => l.id === selL);
    for (const e of L.elements) {
      const a = tuile(e.nom, e.resume || '', e.img || '', 'jeu.html?type=' + L.type + '&lieu=' + L.id + '&el=' + e.id + '&mode=' + mode), p = document.createElement('small'); p.className = 'prog'; a.appendChild(p);
      try { const d = JSON.parse(localStorage.getItem(cle(L.type, L.id, e.id, mode)) || 'null'); if (d && d.time != null) p.textContent = 'Partie en cours — ' + fmt(d.time); } catch (x) { }
    }
  }
  function retour() { if (selL && lieuxDe(selT).length > 1) { selL = ''; dessiner(); return true; } if (selT && TYPES.length > 1) { selT = ''; selL = ''; dessiner(); return true; } return false; }
  return { dessiner, retour, lieu: () => selT && selL ? { type: selT, id: selL } : null };
}
