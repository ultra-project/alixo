#!/bin/bash
# Enregistre la branche tiktok en un seul commit (évite de gonfler le dépôt). Refuse toute autre branche.
set -e; cd "$(dirname "$0")/.."; [ "$(git branch --show-current)" = tiktok ] || { echo "Mauvaise branche"; exit 1; }
git fetch -q origin +refs/heads/tiktok:refs/remotes/origin/tiktok; [ "$(git rev-parse origin/tiktok)" = "$(git rev-parse HEAD)" ] || { echo "La branche a changé en ligne : récupérer d'abord origin/tiktok"; exit 1; }
B=$(git rev-parse HEAD); L=$(date -d '4 days ago' +%F); for f in videos/*.mp4; do n=$(basename "$f"); [[ -f $f && ${n:0:10} < $L ]] && rm "$f"; done || true; for f in carrousels/*/; do n=$(basename "$f"); [[ -d $f && ${n:0:10} < $L ]] && rm -r "$f"; done || true; git add -A; git commit -q --amend -m "${1:-Mise à jour TikTok}"; git push -q --force-with-lease=tiktok:$B origin tiktok; git rev-parse --short HEAD
