'use strict';
/* MODÈLE pour un dépôt de jeu (comme tools/jeu/compose.yaml) : écran de choix générique lu dans le catalogue lieux/index.js (données seules, écrit par l'éditeur, écran « Jeu »).
   Propriétaire 23/12 : la liste des LIEUX d'abord, toujours affichée (même s'il n'y en a qu'un), puis les attractions du lieu choisi ; le type du lieu est écrit sur sa vignette.
   Aucun lieu.js chargé ici (une seule `const LIEU` par page : jeu.html ne charge que celui du lieu choisi, par ?type=&lieu=). Format du catalogue : docs/ref/editeur-general.md.
     const TYPES = [{id, nom}];
     const LIEUX = [{type, id, nom, img?, elements: [{id, nom, rel?, resume?, img?}]}];   // ordre = ordre du menu ; nom = name de la relation OSM rel ; img = vignette img/….jpg
   Usage dans index.html du jeu : <script src="lieux/index.js"></script><script src="choix.js"></script> puis
     const ch = choixJeu({ boite: document.getElementById('els'), titre: document.getElementById('pickTitre'), mode: () => mode, lien: l => '#jouer/' + l.type + '/' + l.id });
     ch.dessiner();          // à rappeler quand le mode change ; ch.choisir(type, lieu) : ouvre un lieu (inconnu ou absent : liste des lieux) ; ch.retour() : remonte aux lieux (false si on y est déjà)
   lien (facultatif) : adresse d'un lieu ; la page appelle alors choisir() quand l'adresse change (bouton « précédent » du navigateur). Sans lien : choix direct au clic.
   Rien de propre à un lieu ni à une attraction ; la clé de sauvegarde est celle du moteur (engine/noyau/sauvegarde.js : t2z.save.<type>.<lieu>.<el>.<mode>). */
function choixJeu(o) {
  const cle = (t, l, el, m) => 't2z.save.' + t + '.' + l + '.' + el + '.' + m;
  let sel = null; // lieu choisi (entrée de LIEUX)
  const fmt = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m) % 60).padStart(2, '0'); // heure de jeu (G.time, en minutes)
  const tuile = (nom, resume, img, href, clic) => { const a = document.createElement('a'); a.className = 'tile card'; a.href = href;
    if (img) { const i = document.createElement('img'); i.src = img; i.width = 630; i.height = 360; i.alt = nom; i.loading = 'lazy'; a.appendChild(i); }
    const h = document.createElement('h3'); h.textContent = nom; a.appendChild(h);
    if (resume) { const p = document.createElement('p'); p.textContent = resume; a.appendChild(p); }
    if (clic) a.onclick = e => { e.preventDefault(); clic(); }; o.boite.appendChild(a); return a; };
  function dessiner() {
    o.boite.textContent = ''; const mode = o.mode ? o.mode() : 'career';
    if (o.titre) o.titre.textContent = sel ? sel.nom : 'Choisir un lieu';
    if (!sel) return LIEUX.forEach(l => { const n = l.elements.length, t = TYPES.find(x => x.id === l.type), v = l.img || (l.elements.find(e => e.img) || {}).img || '';
      tuile(l.nom, (t ? t.nom + ' · ' : '') + n + ' attraction' + (n > 1 ? 's' : ''), v, o.lien ? o.lien(l) : '#', o.lien ? null : () => { sel = l; dessiner(); }); });
    const L = sel;
    for (const e of L.elements) {
      const a = tuile(e.nom, e.resume || '', e.img || '', 'jeu.html?type=' + L.type + '&lieu=' + L.id + '&el=' + e.id + '&mode=' + mode), p = document.createElement('small'); p.className = 'prog'; a.appendChild(p);
      try { const d = JSON.parse(localStorage.getItem(cle(L.type, L.id, e.id, mode)) || 'null'); if (d && d.time != null) p.textContent = 'Partie en cours — ' + fmt(d.time); } catch (x) { }
    }
  }
  function choisir(t, id) { sel = LIEUX.find(l => l.type === t && l.id === id) || null; dessiner(); return !!sel; }
  function retour() { if (!sel) return false; sel = null; dessiner(); return true; }
  return { dessiner, choisir, retour, lieu: () => sel ? { type: sel.type, id: sel.id, nom: sel.nom } : null };
}
