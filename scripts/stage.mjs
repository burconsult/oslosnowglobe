// Explicit allowlist for the static host. Keep the film and working files local.
import { copyFile, mkdir, readdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
const files = ['index.html', 'cover.jpg'];
for (const name of await readdir('dist')) {
  if (![...files, '.vercel', '.gitignore'].includes(name)) throw Error('Unexpected item in dist/ ' + name);
}
await copyFile('index.html', 'dist/index.html');
await copyFile('competition/astra/cover.jpg', 'dist/cover.jpg');
console.log('Staged index.html and cover.jpg in dist/');
