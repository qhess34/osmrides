#!/bin/sh
# Intègre une branche dans main : rebase, recette rapide, avance de main, poussée. Le journal en conflit garde les deux côtés (.gitattributes).
#   sh tools/integrer.sh <branche> [--sans-pousser]
# S'arrête au premier problème (arbre modifié, conflit, recette rouge) : rien n'est poussé.
set -eu
cd "$(dirname "$0")/.."
B=${1:?usage : sh tools/integrer.sh <branche> [--sans-pousser]}
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "Arrêt : fichiers modifiés non commités."; exit 1; }
git fetch -q origin main
git fetch -q origin "$B" 2>/dev/null && git checkout -q -B "$B" "origin/$B" || git checkout -q "$B"
git rebase -q origin/main || { git rebase --abort; git checkout -q main; echo "Arrêt : conflit avec main, à résoudre à la main."; exit 1; }
node tools/recette.js --rapide || { git checkout -q main; echo "Arrêt : recette rouge."; exit 1; }
git checkout -q main
git merge -q --ff-only origin/main
git merge -q --ff-only "$B" || { echo "Arrêt : main local a des commits absents d'origin/main."; exit 1; }
if [ "${2:-}" = --sans-pousser ]; then echo "Intégrée dans main (non poussée)."; else git push -q origin main && echo "Intégrée et poussée."; fi
