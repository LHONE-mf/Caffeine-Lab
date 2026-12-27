#!/usr/bin/env bash
# From repo root, after the pinned SDK and esbuild/uglify steps in wearable-smoke.
set -euo pipefail
normal=$(realpath "${1:?pass the verified normal normalized BIN}")
work=$(mktemp -d)
echo "TEST workdir $work"
git diff --exit-code fdfa2d66abcec2c0b52b919792d068d05fb1befa -- src wearable
git archive HEAD wearable | tar -C "$work" -xf -
suite=tools/p7/gt6
main="$work/wearable/entry/src/main"
js="$main/js/MainAbility"
mkdir -p "$js/pages/bench"
cp "$suite"/bench.* "$js/pages/bench/"
sed -i 's/com.lhonemf.caffeinelab/com.lhonemf.gt6fixture/; /"pages": \[/a\          "pages/bench/bench",
' "$main/config.json"
sed -i 's/Caffeine Lab/TEST GT6/g' "$main/resources/base/element/string.json"
sed -i 's/cf16_/gt6t_/' "$js/app.js"
sed -i "s/{{ caption }}/TEST · synthetic/;s/{{ title }}/{{ 'TEST ' + title }}/" "$js/pages/index/index.hml"
"$LITE_ESBUILD" src/product.js src/watch/runtime.js "$suite/fixture.js" --bundle --platform=neutral --target=es2015 --format=esm --minify --supported:arrow=false --charset=utf8 --outdir="$js/common" --entry-names='[name]'
(
  cd "$work/wearable"
  ohpm install --all
  (cd entry && ohpm install --all)
  hvigorw assembleHap --mode module -p product=default -p buildMode=debug --no-daemon
  cp -a entry/build/default/intermediates/lite_source/default ../stage
  node verify-smoke-bin.js --normalize-config ../stage/config.json
  node compact-lite.cjs ../stage
  mv ../stage/assets/js/MainAbility/pages/bench/bench.js.map ../
  node -e "const fs=require('fs'),p='../stage/assets/js/MainAbility/pages/bench/bench.js';fs.writeFileSync(p,require('./compact-lite.cjs').compact(fs.readFileSync(p)))"
)
lib="$DEVECO_SDK_HOME/default/openharmony"
bin=entry-default-unsigned.bin
java -jar "$lib/js/build-tools/binary-tools/haptobin_tool.jar" --project-path "$work/stage" --bin-path "$work/$bin"
node "$suite/verify.js" "$normal" "$work/$bin"
cd "$work"
mkdir TEST
cp "$lib/toolchains/lib/hap-sign-tool.jar" TEST/
zip -0 -X TEST/GT6-TEST-unsigned.hap "$bin"
cd TEST
sha256sum *.hap *.jar > SHA256SUMS
sha256sum -c SHA256SUMS
zip -X ../GT6-TEST.zip *.hap *.jar SHA256SUMS
sha256sum ../GT6-TEST.zip ../"$bin"
cat SHA256SUMS
