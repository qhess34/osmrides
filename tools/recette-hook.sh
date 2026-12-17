#!/bin/sh
# Recette rapide avant de déclarer un correctif « testé » (docs/ref/recette.md) : sh tools/recette-hook.sh
# Lance node tools/recette.js --rapide depuis la racine du dépôt (≈ 3 min, hors ligne) ; code de sortie de la recette.
# En crochet git avant poussée : ln -s ../../tools/recette-hook.sh .git/hooks/pre-push (dans un dossier de travail git worktree : le .git du dépôt principal).
# Variable RECETTE=complete : recette complète (avant une étiquette).
set -e
cd "$(dirname "$0")/.."
if [ "${RECETTE:-rapide}" = complete ]; then exec node tools/recette.js --complete; fi
exec node tools/recette.js --rapide
