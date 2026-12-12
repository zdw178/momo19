#!/usr/bin/env node
/**
 * 生日来信发布构建脚本
 * 1. 生成单文件离线分享版：生日来信-分享版.html
 * 2. 生成 GitHub Pages 根目录覆盖更新包：GitHub-Pages-修复/
 * 3. 自动校验所有资源引用完整性与 GitHub 25 MiB 单文件上传限制
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const GH_DIR = path.join(ROOT, 'GitHub-Pages-修复');
const SHARE_FILE = path.join(ROOT, '生日来信-分享版.html');
const GITHUB_MAX_BYTES = 25 * 1024 * 1024;

const MIME = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4'
};

const readText = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const dataUrl = rel => {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing referenced asset: ${rel}`);
  }
  const ext = path.extname(full).toLowerCase();
  const mime = MIME[ext];
  if (!mime) throw new Error(`Unsupported MIME type for: ${rel}`);
  return `data:${mime};base64,${fs.readFileSync(full).toString('base64')}`;
};
const scriptString = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const embedAssets = source =>
  source.replace(/assets\/[a-z0-9-]+\.(?:webp|jpg|jpeg|mp3|png)/gi, match => dataUrl(match));

// ---------- 1. 构建单文件离线分享版 ----------
const gift = readText('wardrobe-gift.html').replace(
  'videoSrc: "./scarf.mp4"',
  'videoSrc: ' + scriptString(dataUrl('scarf.mp4'))
);
const wish = readText('3d.html');
const cityPhotos = Object.fromEntries(
  ['nanjing', 'wuhan', 'hefei'].map(city => [city, dataUrl(`assets/${city}-memory.webp`)])
);

const rawBirthdayJs = readText('birthday.js');
const replacedBirthdayJs = rawBirthdayJs
  .replace(
    "memoryImage.src = 'assets/' + memory.city + '-memory.webp';",
    'memoryImage.src = embeddedCityPhotos[memory.city];'
  )
  .replace("giftFrame.src = 'wardrobe-gift.html';", 'giftFrame.srcdoc = embeddedGift;')
  .replace("wishFrame.src = '3d.html';", 'wishFrame.srcdoc = embeddedWish;')
  .replace("giftFrame.removeAttribute('src');", "giftFrame.removeAttribute('srcdoc');");

if (
  replacedBirthdayJs.includes("memoryImage.src = 'assets/'") ||
  replacedBirthdayJs.includes("giftFrame.src = 'wardrobe-gift.html'") ||
  replacedBirthdayJs.includes("wishFrame.src = '3d.html'")
) {
  throw new Error('Failed to rewrite runtime asset/iframe bindings in birthday.js');
}

const appBundle = [
  readText('pencil-strokes.js'),
  readText('pencil.js'),
  replacedBirthdayJs
].join('\n');

const cssBundle = embedAssets(readText('styles.css'));
const htmlBundle = embedAssets(readText('index.html'))
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${cssBundle}\n</style>`)
  .replace(/[ \t]*<script src="birthday\.js" defer><\/script>\r?\n?/, '')
  .replace(/[ \t]*<script src="pencil(?:-strokes)?\.js" defer><\/script>\r?\n?/g, '')
  .replace(
    '</body>',
    () =>
      '<script>\n' +
      `const embeddedGift = ${scriptString(gift)};\n` +
      `const embeddedCityPhotos = ${scriptString(cityPhotos)};\n` +
      `const embeddedWish = ${scriptString(wish)};\n` +
      `${appBundle}\n` +
      '</script>\n</body>'
  );

for (const marker of [
  'src="birthday.js"',
  'href="styles.css"',
  'assets/',
  "giftFrame.src = 'wardrobe-gift.html'",
  "wishFrame.src = '3d.html'"
]) {
  if (htmlBundle.includes(marker)) {
    throw new Error(`Unembedded dependency detected in share bundle: ${marker}`);
  }
}

fs.writeFileSync(SHARE_FILE, htmlBundle, 'utf8');
const shareMiB = (fs.statSync(SHARE_FILE).size / (1024 * 1024)).toFixed(2);
console.log(`[OK] 生成离线分享版: ${path.basename(SHARE_FILE)} (${shareMiB} MiB)`);

// ---------- 2. 同步生成 GitHub-Pages-修复/ ----------
fs.mkdirSync(GH_DIR, { recursive: true });
for (const existing of fs.readdirSync(GH_DIR)) {
  fs.rmSync(path.join(GH_DIR, existing), { force: true, recursive: true });
}

const ghHtml = readText('index.html').replaceAll('assets/', './');
const ghCss = readText('styles.css').replaceAll('assets/', './');
const ghJs = readText('birthday.js').replace("'assets/'", "'./'");

fs.writeFileSync(path.join(GH_DIR, 'index.html'), ghHtml, 'utf8');
fs.writeFileSync(path.join(GH_DIR, 'styles.css'), ghCss, 'utf8');
fs.writeFileSync(path.join(GH_DIR, 'birthday.js'), ghJs, 'utf8');
fs.copyFileSync(path.join(ROOT, 'pencil.js'), path.join(GH_DIR, 'pencil.js'));
fs.copyFileSync(path.join(ROOT, 'scarf.mp4'), path.join(GH_DIR, 'scarf.mp4'));

// 本次更新涉及新增或替换的图片素材一并放入 GitHub-Pages-修复 以便一次拖入上传
const updatedAssets = [
  'cover-phone.webp',
  'cover-mailbox.webp',
  'polaroid-photo.webp',
  'open-envelope.webp',
  'sticker-gift.webp',
  'sticker-cake.webp',
  'sticker-hat.webp',
  'sticker-wax-seal.webp',
  'wish-cake.webp',
  'travel-map.webp',
  'hefei-memory.webp',
  'wardrobe-cabinet.webp',
  'wardrobe-armchair.webp',
  'wardrobe-door-left.webp',
  'wardrobe-door-right.webp'
];
for (const assetName of updatedAssets) {
  const srcPath = path.join(ROOT, 'assets', assetName);
  if (!fs.existsSync(srcPath)) throw new Error(`Missing updated asset: assets/${assetName}`);
  fs.copyFileSync(srcPath, path.join(GH_DIR, assetName));
}

// 校验所有 GitHub Pages 引用在本地 assets/ 下均存在且单文件 < 25 MiB
const referencedAssets = new Set();
for (const content of [ghHtml, ghCss]) {
  for (const m of content.matchAll(/\.\/([a-z0-9-]+\.(?:webp|jpg|jpeg|png|mp3))/gi)) {
    referencedAssets.add(m[1]);
  }
}
for (const city of ['nanjing', 'wuhan', 'hefei']) {
  referencedAssets.add(`${city}-memory.webp`);
}

for (const assetName of referencedAssets) {
  const localPath = path.join(ROOT, 'assets', assetName);
  if (!fs.existsSync(localPath)) {
    throw new Error(`GitHub Pages reference missing locally: assets/${assetName}`);
  }
  const size = fs.statSync(localPath).size;
  if (size >= GITHUB_MAX_BYTES) {
    throw new Error(`Asset exceeds GitHub 25 MiB limit: ${assetName} (${size} bytes)`);
  }
}

console.log(`[OK] 校验通过：共 ${referencedAssets.size} 个静态素材全部存在且 < 25 MiB`);
console.log('[OK] GitHub-Pages-修复/ 待上传清单：');
for (const f of fs.readdirSync(GH_DIR).sort()) {
  const sizeKB = (fs.statSync(path.join(GH_DIR, f)).size / 1024).toFixed(1);
  console.log(`     - ${f} (${sizeKB} KB)`);
}
