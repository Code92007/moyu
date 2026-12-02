import { cp, mkdir, rm } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true });
await mkdir('dist');
for (const entry of ['index.html', 'src', 'data', 'favicon.svg', 'licenses', '.nojekyll']) await cp(entry, `dist/${entry}`, { recursive: true });
console.log('静态网站已生成至 dist/');
