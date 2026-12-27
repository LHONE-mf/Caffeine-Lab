#!/bin/sh
# From the repository root, pass a new output directory outside the checkout.
set -eu
out=${1:?Usage: sh docs/p8/proofs.sh NEW_DIRECTORY}
sha256sum -c docs/p8/SHA256SUMS
mkdir "$out"
for lang in ru en zh; do
    mkdir "$out/$lang"
    for screen in home add plan history; do
        magick "docs/p8/original/$screen-$lang.jpg" -resize 840x840 -strip -quality 95 "$out/$lang/$screen.jpg"
    done
done
magick wearable/entry/src/main/resources/base/media/icon.png -transparent '#331d12' \
    -sample 216x216 -strip "PNG32:$out/icon.png"
