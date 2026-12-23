import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, normalize, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The GRID data license allows local use only. Derived files are served from ./derived by the
// dev and preview servers and are never copied into the production build, so a deployed copy
// of the app ships without any match data.
function localDerivedData(): Plugin {
  const root = resolve(__dirname, 'derived');
  const handler = (req: { url?: string }, res: any, next: () => void) => {
    const url = (req.url ?? '').split('?')[0];
    const marker = '/derived/';
    const at = url.indexOf(marker);
    if (at === -1) return next();
    const file = normalize(resolve(root, decodeURIComponent(url.slice(at + marker.length))));
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.statusCode = 404;
      return res.end('not found');
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    createReadStream(file).pipe(res);
  };
  return {
    name: 'local-derived-data',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localDerivedData()]
});
