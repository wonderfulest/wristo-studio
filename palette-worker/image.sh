#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
dist=$(mktemp -d ../generated/palette-image.XXXXXXXX)
node palette-worker/build.mjs "$dist"
cp -R palette-worker/{browser.mjs,server.mjs,test.mjs,node_modules,Dockerfile} "$dist/"
tag=ghcr.io/wonderfulest/wristo-palette:$(git rev-parse --short=12 HEAD)
tar -C "$dist" -cf - assets palette-worker/index.html browser.mjs server.mjs test.mjs node_modules Dockerfile | docker build --platform linux/amd64 -t "$tag" -
docker run --platform linux/amd64 --rm --network none --shm-size 256m "$tag" node test.mjs
echo "$tag"
