import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {accounts} from './server/dev';

// Clean page addresses. Each name is served by the page file beside it, so /books needs no ".html".
const PAGES: Record<string, string> = {
  index: 'landing.html',
  explore: 'bookshelf.html',
  books: 'books.html',
  kids: 'bookshelf.html',
  games: 'bookshelf.html',
  devotionals: 'bookshelf.html',
  journals: 'bookshelf.html',
  cafe: 'bookshelf.html',
  ebooks: 'ebooks.html',
  account: 'account.html',
  admin: 'admin.html',
  privacy: 'privacy.html',
};

function cleanAddresses(): Plugin {
  let outDir = '';
  return {
    name: 'clean-addresses',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    // While developing, answer each clean address with its page file
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [address, query] = (req.url ?? '').split('?');
        const name = address === '/' ? 'index' : address.slice(1);
        if (Object.hasOwn(PAGES, name)) req.url = `/${PAGES[name]}${query ? `?${query}` : ''}`;
        next();
      });
    },
    // In the build, save a copy of the page under each clean name (index.html becomes the home page)
    closeBundle(error?: Error) {
      if (error) return;
      for (const [name, file] of Object.entries(PAGES)) {
        if (`${name}.html` !== file) fs.copyFileSync(path.join(outDir, file), path.join(outDir, `${name}.html`));
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      cleanAddresses(),
      accounts(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
