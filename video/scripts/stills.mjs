// Renderiza quadros representativos para inspeção. Uso: node scripts/stills.mjs 30 150 600 ...
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';
const frames = process.argv.slice(2).map(Number);
const out = path.resolve('out/stills');
fs.mkdirSync(out, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public')});
const comp = await selectComposition({serveUrl, id: 'LibrAIPromo'});
for (const f of frames) {
  await renderStill({composition: comp, serveUrl, frame: f, output: `${out}/f${String(f).padStart(4, '0')}.png`, imageFormat: 'png'});
  console.log('frame', f);
}
