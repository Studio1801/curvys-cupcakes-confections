// Builds the site into dist/.  Add --single to also make one-file previews that open without a server.
import { build } from 'esbuild';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const read = (path) => readFile(path, 'utf8');
const single = process.argv.includes('--single');
const fonts = [['Anton', 400, 'anton-400'], ['Caveat Brush', 400, 'caveat-brush-400'], ['DM Sans', 400, 'dm-sans-400'], ['DM Sans', 500, 'dm-sans-500'], ['DM Sans', 700, 'dm-sans-700']];
const types = { jpg: 'image/jpeg', webp: 'image/webp' };
const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
const inline = (code) => code.replaceAll('</script', '<\\/script');

const bundled = await build({ entryPoints: ['src/kitchen.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'eof' });
const kitchen = bundled.outputFiles[0].text;
const [site, motionCss, motionJs, siteOnly, pageCss, siteBase, bridge, editorBase, editorMain, content] = await Promise.all(
  ['site.html', 'motion.css', 'motion.js', 'site.css', 'order-page.css', 'site.js', 'bridge.js', 'editor.css', 'editor.js', 'content.json'].map((name) => read('src/' + name)));
const siteCss = motionCss + siteOnly, siteJs = motionJs + siteBase, editorCss = motionCss + editorBase, editorJs = motionJs + editorMain;
const photos = (await readdir('assets/img')).map((file) => [file.replace(/\.\w+$/, ''), file]);

const base64 = async (path, type) => 'data:' + type + ';base64,' + (await readFile(path)).toString('base64');
const faces = async (list, url) => (await Promise.all(list.map(async ([family, weight, file]) =>
  `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url(${await url(file)}) format('woff2')}`))).join('\n');
const fill = (template, parts) => Object.entries(parts).reduce((text, [key, value]) => text.replace('{{' + key + '}}', () => value), template);

function shell({ web = '', start, title, head, siteHtml, images, script }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
${head}
</head>
<body data-start="${start}"${web}>
<div id="app"></div>
<noscript><p>Turn on JavaScript to see this website.</p></noscript>
<script type="application/json" id="d-site">${json(siteHtml)}</script>
<script type="application/json" id="d-imgs">${json(images)}</script>
<script type="application/json" id="d-seed">${json(JSON.parse(content))}</script>
${script}
</body>
</html>
`;
}
const pages = [['index', 'site', 'Curvy’s Cupcakes &amp; Confections'], ['editor', 'editor', 'Curvy’s website editor'],
  ['orders', 'orders', 'Curvy’s orders'], ['order', 'order', 'Your order | Curvy’s Cupcakes &amp; Confections']];

// The deployed version: small pages, with photos, fonts and scripts as separate files the browser can keep.
await rm('dist', { recursive: true, force: true });
await mkdir('dist/assets', { recursive: true });
await cp('assets', 'dist/assets', { recursive: true });
await cp('licenses', 'dist/licenses', { recursive: true });
const put = async (name, text) => {
  const file = '/assets/' + name.replace('.', '.' + createHash('sha256').update(text).digest('hex').slice(0, 8) + '.');
  await writeFile('dist' + file, text);
  return file;
};
const url = (file) => '/assets/fonts/' + file + '.woff2';
const files = {
  siteCss: await put('site.css', [await faces(fonts, url), siteCss, pageCss].join('\n')),
  kitchen: await put('kitchen.js', kitchen),
  siteJs: await put('site.js', siteJs + '\n' + bridge),
  editorCss: await put('editor.css', await faces(fonts.slice(2), url) + '\n' + editorCss),
  editorJs: await put('editor.js', editorJs)
};
const siteHtml = fill(site, {
  SITE_HEAD: `<link rel="stylesheet" href="${files.siteCss}">`,
  SITE_SCRIPTS: `<script src="${files.kitchen}"></script>\n<script src="${files.siteJs}"></script>`
});
const images = Object.fromEntries(photos.map(([name, file]) => [name, '/assets/img/' + file]));
for (const [name, start, title] of pages) {
  await writeFile(`dist/${name}.html`, shell({ web: ' data-web="1"', start, title, siteHtml, images,
    head: `<link rel="preload" href="/assets/fonts/dm-sans-400.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="/assets/fonts/${start === 'site' || start === 'order' ? 'anton-400' : 'dm-sans-500'}.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="${files.editorCss}">`, script: `<script src="${files.editorJs}"></script>` }));
}
await writeFile('dist/robots.txt', 'User-agent: *\nDisallow: /\n');

if (single) {
  await mkdir('preview', { recursive: true });
  const font = (file) => base64('assets/fonts/' + file + '.woff2', 'font/woff2');
  const packed = Object.fromEntries(await Promise.all(photos.map(async ([name, file]) => [name, await base64('assets/img/' + file, types[file.split('.').pop()])])));
  const packedSite = fill(site, {
    SITE_HEAD: '<style>' + [await faces(fonts, font), siteCss, pageCss].join('\n') + '</style>',
    SITE_SCRIPTS: '<script>' + inline(kitchen) + '</script>\n<script>' + inline(siteJs + '\n' + bridge) + '</script>'
  });
  for (const [, start, title] of [pages[0], pages[2]]) {
    await writeFile(`preview/${start === 'site' ? 'Curvys website preview' : 'Curvys editor and orders'}.html`, shell({ start, title, siteHtml: packedSite, images: packed,
      head: '<style>' + await faces(fonts.slice(2), font) + '\n' + editorCss + '</style>', script: '<script>' + inline(editorJs) + '</script>' }));
  }
}
console.log('Built dist/' + (single ? ' and preview/' : ''));
