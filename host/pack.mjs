// Gets the game ready for the browsers of your friends. The scripts are packed into one file, the same way as "Export" in Spritez, but pictures, sounds and letters stay files
// of their own, so a browser only fetches them once. Everything is done in memory: nothing in the folder of the game changes.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

export const GAME = path.resolve(import.meta.dirname, '..');
const ENGINE = path.resolve(process.env.SPRITEZ ?? 'C:/spritez');      // where Spritez lives on this computer
const SKIP = new Set(['.git', '.spritez', '.claude', '.vscode', 'node_modules', 'export', 'host']);
const TYPES = { js: 'text/javascript; charset=utf-8', html: 'text/html; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', woff2: 'font/woff2', ttf: 'font/ttf', glb: 'model/gltf-binary' };
const gzip = promisify(zlib.gzip), name = (data) => createHash('sha256').update(data).digest('base64url').slice(0, 16), typeOf = (file) => TYPES[file.split('.').pop().toLowerCase()];

/** Runs in the browser of a friend when the game cannot start there. Otherwise they would look at an empty page, and nobody would know why. */
const FAILED = `(e) => {
  console.error(e);
  const ui = document.querySelector('#ui'), text = /WebGL/.test(e.message) ? 'This browser cannot draw in 3D right now. Switch on “graphics acceleration” in its settings and start it again, or take another browser.' : 'The game could not start here. Load the page again, or take another browser.';
  ui.className = ''; ui.innerHTML = '<div class="spot center" style="white-space: normal; width: min(30em, 86vw); color: #f4ecd8; font-size: 19px; line-height: 1.5">' + text + '</div>';
}`;

async function walk(dir, base = '') {
  const all = await Promise.all((await fs.readdir(dir, { withFileTypes: true })).filter((e) => !SKIP.has(e.name)).map((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`])));
  return all.flat();
}
/** One thing that is handed out. Packed tighter where that helps, with gzip: the tighter brotli is only understood on lines with a lock (https). */
async function parcel(body, type, squeeze) {
  const small = squeeze && await gzip(body, { level: 6 });
  return { type, body, small: small && small.length < body.length * 0.95 ? small : null };
}

/** Gives back { build, page, files }: the name of this version, the page itself, and a Map with everything else that a browser may ask for. `peek`: tests may look inside. */
export async function packGame({ peek = false } = {}) {
  let build;
  try { ({ build } = createRequire(path.join(ENGINE, 'package.json'))('esbuild')); } catch { throw new Error(`Spritez was not found in ${ENGINE}. It is needed to pack the game.`); }
  const { fileKind } = await import(pathToFileURL(path.join(ENGINE, 'engine/schema.js')));
  const info = JSON.parse(await fs.readFile(path.join(GAME, 'project.json'), 'utf8')), list = await walk(GAME), json = {}, assets = {}, scripts = new Set(), files = new Map();
  await Promise.all(list.map(async (f) => {
    const kind = fileKind(f), full = path.join(GAME, f);
    if (kind === 'scene' || kind === 'prefab') { json[f] = JSON.parse(await fs.readFile(full, 'utf8')); for (const o of json[f].objects) for (const s of o.scripts ?? []) scripts.add(s.file); }
    else if (f.startsWith('scripts/') && f.endsWith('.js')) { for (const [, s] of (await fs.readFile(full, 'utf8')).matchAll(/['"`](scripts\/[^'"`\n]+\.js)['"`]/g)) if (list.includes(s)) scripts.add(s); }
    else if (['model', 'image', 'audio', 'font'].includes(kind)) {
      const data = await fs.readFile(full), at = `f/${name(data)}.${f.split('.').pop().toLowerCase()}`;
      files.set(`/${at}`, await parcel(data, typeOf(f), kind === 'model' || f.endsWith('.wav'))); assets[f] = at;
    }
  }));
  const entry = `import { start } from ${JSON.stringify(path.join(ENGINE, 'engine/exported.js'))};\nstart({ ${[...scripts].sort().map((s) => `${JSON.stringify(s)}: () => import(${JSON.stringify(path.join(GAME, s))})`).join(', ')} }).catch(${FAILED});`;
  const packed = await build({ stdin: { contents: entry, resolveDir: ENGINE }, bundle: true, write: false, minify: true, format: 'iife', target: 'chrome110', logLevel: 'silent', legalComments: 'none', keepNames: true, alias: { spritez: path.join(ENGINE, 'engine/index.js') }, nodePaths: [path.join(ENGINE, 'node_modules')] });
  const code = packed.outputFiles[0].text, id = name(code + JSON.stringify([json, assets]));
  const script = Buffer.from(`window.HOSTED=${JSON.stringify({ build: id, ...(peek && { peek }) })};window.SPRITEZ=${JSON.stringify({ name: info.name, startScene: info.startScene, json, assets })};\n${code}`);
  files.set(`/game.${id}.js`, await parcel(script, TYPES.js, true));
  const page = Buffer.from(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${info.name}</title><link rel="icon" href="data:,">
<style>${await fs.readFile(path.join(ENGINE, 'engine/page.css'), 'utf8')}</style></head>\n<body><canvas tabindex="0"></canvas><div id="ui" class="loading"></div><script src="game.${id}.js"></script></body></html>`);
  return { build: id, page: { type: TYPES.html, body: page, small: null }, files };
}
