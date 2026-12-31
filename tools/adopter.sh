#!/bin/sh
# Adopte une version du moteur dans un dépôt de jeu (docs/versions.md) : change MOTEUR, teste avec le moteur de cette étiquette, commite, pousse.
#   sh tools/adopter.sh <version> [--parcs=../osmrides_parks] [--tous] [--pousser]
# Sans --tous : check de la première attraction (rien de changé dans les données). Avec --tous : check, save et mobile des six montagnes russes, eau.js des parcours d'eau (cœur du moteur changé).
# Sans --pousser : commité, pas poussé. S'arrête au premier échec ; le changement reste alors dans le dépôt de jeu, non commité.
set -eu
LIB=$(cd "$(dirname "$0")/.." && pwd)
V=${1:?usage : sh tools/adopter.sh <version> [--parcs=…] [--tous] [--pousser]}; shift
PARCS="$LIB/../osmrides_parks"; TOUS=0; POUSSER=0
for a in "$@"; do case $a in --parcs=*) PARCS=${a#--parcs=};; --tous) TOUS=1;; --pousser) POUSSER=1;; *) echo "option inconnue : $a"; exit 2;; esac; done
PARCS=$(cd "$PARCS" && pwd)
git -C "$LIB" fetch -q origin "refs/tags/$V:refs/tags/$V" || { echo "Arrêt : l'étiquette $V n'existe pas (posée par le propriétaire)."; exit 1; }
[ -z "$(git -C "$PARCS" status --porcelain --untracked-files=no)" ] || { echo "Arrêt : $PARCS a des fichiers modifiés."; exit 1; }
git -C "$PARCS" pull -q --ff-only
T="$PARCS/../moteur-$V-essai"; [ ! -e "$T" ] || { echo "Arrêt : $T existe déjà."; exit 1; }; mkdir "$T"; trap 'rm -rf "$T"' EXIT
# jeu.html n'accepte qu'un chemin relatif en minuscules (a-z 0-9 _ . / -) ; sinon il charge en silence le moteur publié
case $V in *[!a-z0-9.]*) echo "Arrêt : nom de version inattendu : $V"; exit 2;; esac
git -C "$LIB" archive "$V" engine | tar -x -C "$T"
sed -i "s/const MOTEUR='[^']*'/const MOTEUR='$V'/" "$PARCS/jeu.html"
grep -q "const MOTEUR='$V'" "$PARCS/jeu.html" || { echo "Arrêt : MOTEUR introuvable dans jeu.html."; exit 1; }
export MOTEUR="../$(basename "$T")/engine/" NODE_PATH="${NODE_PATH:-$(npm root -g)}"
cd "$PARCS"
if [ $TOUS = 1 ]; then TESTS="check save mobile"; ELS="zeus goudurix oziris hourra vol-d-icare pegase-express"; else TESTS=check; ELS=zeus; fi
for t in $TESTS; do for e in $ELS; do
  if node "tools/$t.js" "$e" > "$T/log" 2>&1; then echo "PASS $t $e"; else echo "FAIL $t $e"; tail -15 "$T/log"; exit 1; fi
done; done
if [ $TOUS = 1 ] && [ -f tools/eau.js ]; then # parcours d'eau : check, save et mobile sont écrits pour des trains
  for E in menhir-express revanche-des-pirates romus-et-rapidus; do [ -f "lieux/parc/asterix/$E.js" ] || continue
    if OSMRIDES="$LIB" node tools/eau.js $E > "$T/log" 2>&1; then echo "PASS eau $E"; else echo "FAIL eau $E"; grep FAIL "$T/log"; exit 1; fi; done
fi
git checkout -q -- lieux 2>/dev/null || true
git add jeu.html && git commit -qm "Adopt engine $V"
if [ $POUSSER = 1 ]; then git push -q origin HEAD:main && echo "Adoptée et poussée."; else echo "Adoptée (commit local, non poussé)."; fi
