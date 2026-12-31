// Puts together the folder that Cloudflare Pages takes: the pages that Next.js built, and a small worker for the API.
import { cpSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });
cpSync('.next/static', 'dist/_next/static', { recursive: true });
cpSync('app/icon.svg', 'dist/icon.svg');

// The pages never change after the build, so they are plain files and cost no processor time.
for (const [page, file] of Object.entries({ index: 'index', owner: 'owner', '_not-found': '404' })) {
  cpSync(`.next/server/app/${page}.html`, `dist/${file}.html`);
}

// Only the API wakes the worker. Wrangler bundles this file when it runs or deploys.
writeFileSync('dist/_worker.js', "export { default } from '../cloudflare/worker.ts';\n");
writeFileSync('dist/_routes.json', JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] }));
