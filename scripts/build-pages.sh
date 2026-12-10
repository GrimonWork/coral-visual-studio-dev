#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
# Pages serves this directory under the repository name.
rm -rf -- dist
mkdir -p dist/assets dist/fonts
cp builder/{index.html,studio.css,banner.css,coral-components.css,vs.css,model.js,banner.js,controls.js,review.js,vs-data.js,vs-model.js,vs-render.js,vs-zip.js,vs-preview.js,vs-studio.js,studio.js} dist/
cp builder/assets/html-to-image{.js,-LICENSE.txt} builder/assets/manifest.js builder/assets/*.png builder/assets/*.jpg dist/assets/
cp builder/fonts/SuisseIntl-{Regular,Medium,SemiBold}.otf dist/fonts/
# Ready-made series from Figma are internal Coral Club materials: published only on an explicit decision.
if [[ "${INCLUDE_FIGMA_SERIES:-0}" == "1" ]]; then
  cp builder/vs-series.js dist/
  cp -R builder/assets/series dist/assets/
else
  sed -i.bak '/<script defer src="vs-series.js"><\/script>/d' dist/index.html && rm -f dist/index.html.bak
fi
for script in dist/*.js dist/assets/manifest.js; do
  node --check "$script"
done
touch dist/.nojekyll
