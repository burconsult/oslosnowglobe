// Bundle the renderer, UI and third-party notices into one offline HTML file.
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const r = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife',
  write: false, legalComments: 'none', target: 'es2022'
});
// Trim indentation inside the library's multi-line GLSL blocks, keeping directive boundaries.
const js = r.outputFiles[0].text.replace(/^[ \t]*\t+|[ \t]+$/gm, '').replace(/<\/script/g, '<\\/script');
const css = await transform(readFileSync('src/style.css', 'utf8'), { loader: 'css', minify: true });
const libraries = ['three', 'three-mesh-bvh', 'three-gpu-pathtracer'];
const licenses = libraries.map(name => readFileSync('node_modules/' + name + '/LICENSE', 'utf8'));
const notices = libraries.map((name, i) => name + ' — ' + licenses[i].match(/^Copyright.*$/m)[0]);
const permission = licenses[0].slice(licenses[0].indexOf('Permission is hereby granted'));
const html = readFileSync('src/page.html', 'utf8')
  .replace(/^[ \t]+/gm, '')
  .replace('/*STYLE*/', () => css.code)
  .replace('/*BUNDLE*/', () => js)
  .replace('</html>', () => '<!--\nMIT License\n' + notices.join('\n') + '\n\n' + permission + '-->\n</html>');
writeFileSync('index.html', html);
console.log('index.html', Buffer.byteLength(html), 'bytes');
