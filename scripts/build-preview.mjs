// Build one offline HTML file without a bundler, remote assets or a server.
// The trial save is earned by exercising the same game actions as a normal player.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname, extname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { prepareSouth, prepareRiver, prepareJiangling, prepareSummit, play } from '../tests/fixtures/campaign.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
const preview = join(root, 'preview', 'Xiongshi-Jiuzhou.html');
const mime = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const art = {};

function collect(folder) {
  for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
    const file = posix.join(folder, entry.name);
    // Keep the source JPEGs available to artists without embedding full-resolution
    // masters a second time in the playable build.
    if (file === 'assets/portraits' || file === 'assets/scenes') continue;
    if (entry.isDirectory()) collect(file);
    else if (entry.isFile() && mime[extname(file)]) {
      art[file] = [mime[extname(file)], readFileSync(join(root, file)).toString('base64')];
    }
  }
}
collect('assets');

// This project only uses named imports, declarations and export lists.
// Keep file scopes private and reject other module syntax instead of guessing.
const emitted = new Set();
const bundle = [];
function fields(list, exporting) {
  return list.split(',').map(name => name.trim()).filter(Boolean).map(field => {
    const [a, b] = field.split(/\s+as\s+/);
    return !b ? a : exporting ? b + ': ' + a : a + ': ' + b;
  }).join(', ');
}
function emit(file) {
  if (emitted.has(file)) return;
  emitted.add(file);
  const names = [];
  let code = read(file)
    .replace(/^import\s*\{([^}]*)\}\s*from\s*["'](.+?)["'];/gm, (_, list, path) => {
      const source = posix.join(posix.dirname(file), path);
      emit(source);
      return 'const { ' + fields(list, false) + ' } = modules[' + JSON.stringify(source) + '];';
    })
    .replace(/^export (const|function) (\w+)/gm, (_, kind, name) => {
      names.push(name);
      return kind + ' ' + name;
    })
    .replace(/^export\s*\{([^}]*)\};/gm, (_, list) => {
      names.push(fields(list, true));
      return '';
    });
  if (file === 'js/main.js') {
    const draw = 'const resolveArt = quickArt(document.getElementById("campaign-symbols"),document.getElementById("campaign-faces"));';
    assert.ok(code.includes(draw), 'Review the HTML asset mapping after changing draw()');
    code = code.replace(draw, 'const resolveArt = artwork;');
  }
  assert.doesNotMatch(code, /^(import|export)\s/m);
  bundle.push('modules[' + JSON.stringify(file) + '] = (() => {\n' + code +
    '\nreturn { ' + names.join(', ') + ' };\n})();');
}
emit('js/main.js');

// In the browser, decode assets only once, when they first appear on screen.
// The HTML is self-contained even if the browser blocks local file requests.
function assets(images) {
  const cache = new Map();
  function url(file) {
    if (!images[file]) throw new Error('Missing artwork ' + file);
    if (!cache.has(file)) {
      const [type, data] = images[file];
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      cache.set(file, URL.createObjectURL(new Blob([bytes], { type })));
    }
    return cache.get(file);
  }
  return text => text.replace(/(src="|url\(["']?)(?:\.\.\/)?(assets\/[\w./-]+\.(?:webp|jpg|svg))(?=["')])/g,
    (_, prefix, file) => prefix + url(file));
}

const cssFiles=['css/game.css','css/realm.css','css/tavern.css','css/command.css','css/march.css','css/alliance.css','css/river.css','css/muster.css','css/jiangling.css','css/crown.css'];
const css = cssFiles.map(read).join('\n');
for (const [, file] of css.matchAll(/\.\.\/(assets\/[\w./-]+\.(?:webp|jpg|svg))/g)) {
  assert.ok(art[file], 'Missing CSS asset ' + file);
}
const boot = [
  '(() => { "use strict";',
  'const modules = Object.create(null);',
  'const artwork = (' + assets.toString() + ')(JSON.parse(document.getElementById("art-bank").textContent));',
  'document.getElementById("game-css").textContent = artwork(' + JSON.stringify(css) + ');',
  ...bundle,
  '})();',
].join('\n');
new Script(boot);
const release = process.argv.includes('--release');
const json = object => JSON.stringify(object).replaceAll('<', '\\u003c');
function crownTrial() {
  const s=prepareSummit();
  return {...s,previewOnly:true,lastReal:0,lord:"长风",reports:[],news:[],chat:[]};
}
function portTrial() {
  const s=prepareJiangling();
  return {...s,previewOnly:true,lastReal:0,lord:"长风",reports:[],news:[],chat:[]};
}
function riverTrial() {
  const s=prepareRiver();
  return {...s,previewOnly:true,lastReal:0,lord:"长风",reports:[],news:[],chat:[]};
}
function buildTrial() {
  const s = prepareSouth();
  play(s).act("place", "zhangliang", 3);
  play(s).act("arm");
  s.previewOnly = true;
  s.lastReal = 0; // revive() supplies the actual starting time on each device.
  s.reports = [];
  s.news = [];
  s.lord = '长风';
  s.chat = [];
  const html = read('index.html')
    .replace(/  <link rel="preload".*\n/, '')
    .replace('href="assets/favicon.svg"', () => 'href="data:image/svg+xml;base64,' + art['assets/favicon.svg'][1] + '"')
    .replace('<link rel="stylesheet" href="css/realm.css">', '')
    .replace('<link rel="stylesheet" href="css/tavern.css">', '')
    .replace('<link rel="stylesheet" href="css/command.css">', '')
    .replace('<link rel="stylesheet" href="css/march.css">', '')
    .replace('<link rel="stylesheet" href="css/alliance.css">', '')
    .replace('<link rel="stylesheet" href="css/river.css">', '')
    .replace('<link rel="stylesheet" href="css/muster.css">', '')
    .replace('<link rel="stylesheet" href="css/jiangling.css">', '')
    .replace('<link rel="stylesheet" href="css/crown.css">', '')
    .replace('<link rel="stylesheet" href="css/game.css">', '<style id="game-css"></style>')
    .replace('<script type="module" src="js/main.js"></script>', () => [
      '<script id="campaign-sample" type="application/json">' + json(s) + '</script>',
      '<script id="crown-sample" type="application/json">' + json(crownTrial()) + '</script>',
      '<script id="port-sample" type="application/json">' + json(portTrial()) + '</script>',
      '<script id="river-sample" type="application/json">' + json(riverTrial()) + '</script>',
      '<script id="art-bank" type="application/json">' + json(art) + '</script>',
      '<script>\n' + boot.replace(/<\/script/gi, '<\\/script') + '\n</script>',
    ].join('\n  '));
  assert.ok(html.includes('id="campaign-sample"') && html.includes('<title>雄狮九州</title>'));
  assert.doesNotMatch(html, /<script[^>]+src=|<link rel="stylesheet"/);
  mkdirSync(dirname(preview), { recursive: true });
  writeFileSync(preview, html);
  console.log('Built', preview, emitted.size, 'modules,', Object.keys(art).length, 'images,', Buffer.byteLength(html), 'bytes.');
  return s;
}
const s = release ? null : buildTrial();

// For hosted mobile play, keep the original modules and lazy image requests.
// Only the preview receives an earned checkpoint. The release loads the player's own save.
if (release || process.argv.includes('--static')) {
  const folder = join(root, 'preview', release ? 'release' : 'web');
  // A returning player may still have older modules cached at this URL.
  // Stamp the complete module graph together so imports never mix releases.
  const hash = createHash("sha256").update(css);
  for (const file of emitted) hash.update(file).update(read(file));
  const cacheKey = hash.digest("hex").slice(0,12);
  for (const path of [...emitted, ...cssFiles, ...Object.keys(art)]) {
    const to = join(folder, path);
    mkdirSync(dirname(to), { recursive: true });
    if (emitted.has(path)) {
      const source=read(path).replace(/(\bfrom\s*["']\.[^"']*\.js)(?=["'])/g,`$1?v=${cacheKey}`);
      writeFileSync(to,source);
    } else copyFileSync(join(root, path), to);
  }
  // Bundle small repeated symbols with the title. Larger illustrations are
  // individual, on-demand local requests. No extra server is required.
  const symbols = Object.fromEntries(Object.entries(art)
    .filter(([path])=>/^assets\/art\/(realm\/(insignia|camps)-|ui\/icon_|battle\/(flag_|ui_vs))/.test(path))
    .map(([path,[,bytes]])=>[path,bytes]));
  // Keep a small version of every face in the page so an uncached roster or
  // a failed portrait request never leaves a blank card. No duplicate images
  // are shipped inside the self-contained offline build.
  const minis = JSON.parse(read("assets/art/officer-miniatures.json"));
  const faces = {};
  for (const [path,[,bytes]] of Object.entries(art)) {
    if (!path.startsWith("assets/art/officers/")) continue;
    const thumbnail = minis[posix.basename(path)];
    const hash = createHash("sha256").update(Buffer.from(bytes,"base64")).digest("hex");
    assert.equal(thumbnail?.source, hash, "Regenerate portrait previews with node scripts/pack-miniatures.mjs for "+path);
    faces[path] = thumbnail.webp;
  }
  const page = read('index.html')
    .replace(/((?:href|src)="(?:js|css)\/[\w.-]+\.(?:js|css))"/g, `$1?v=${cacheKey}"`)
    .replace('assets/art/realm/county.webp',release ? 'assets/art/realm/county.webp' : 'assets/art/campaign/fronts.webp')
    .replace('  <script type="module"', () =>
    (release ? '' : '  <script type="application/json" id="campaign-sample">' + json(s) + '</script>\n') +
    (release ? '' : '  <script type="application/json" id="crown-sample">' + json(crownTrial()) + '</script>\n') +
    (release ? '' : '  <script type="application/json" id="port-sample">' + json(portTrial()) + '</script>\n') +
    (release ? '' : '  <script type="application/json" id="river-sample">' + json(riverTrial()) + '</script>\n') +
    '  <script type="application/json" id="campaign-faces">' + json(faces) + '</script>\n' +
    '  <script type="application/json" id="campaign-symbols">' + json(symbols) + '</script>\n  <script type="module"');
  const samples=[...page.matchAll(/id="(\w+-sample)">(.*?)<\/script>/g)];
  assert.equal(samples.length,release?0:4);
  for(const [,id,raw] of samples)assert.equal(JSON.parse(raw).previewOnly,true,id);
  writeFileSync(join(folder, 'index.html'), page);
  console.log(release ? 'Public build' : 'Static preview', folder, cacheKey);
}
