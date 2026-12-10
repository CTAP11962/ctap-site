// Copies the wording in content/*.json into public/js so the pages also work
// when you open public/index.html by double-clicking it (no server).
// Run it after editing the JSON files:  npm run build-content
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const jobs = [
  ['content/ctap-content.json', 'public/js/content-data.js', 'CTAP_CONTENT'],
  ['content/ctap-coats.json', 'public/js/coats-data.js', 'CTAP_COATS']
];
for (const [src, out, name] of jobs) {
  const data = JSON.parse(fs.readFileSync(path.join(root, src), 'utf8')); // stops here if the JSON has a mistake
  fs.writeFileSync(path.join(root, out), `// Built from ${src} by scripts/build-content.js. Edit the JSON file, not this one.\nwindow.${name} = ${JSON.stringify(data)};\n`);
  console.log(`Wrote ${out}`);
}
