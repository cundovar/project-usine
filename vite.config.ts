import { cpSync, createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const VISITES = resolve(import.meta.dirname, 'visites');
const TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

/**
 * Les visites sont des données, pas du code : servies telles quelles en développement, copiées à côté du lecteur
 * au build. Ajouter une visite ne reconstruit pas le moteur.
 */
function visites(): Plugin {
  return {
    name: 'visites',
    configureServer(serveur) {
      serveur.middlewares.use('/visites', (requete, reponse, suite) => {
        const chemin = normalize(decodeURIComponent((requete.url ?? '').split('?')[0] ?? ''));
        const fichier = join(VISITES, chemin);
        if (!fichier.startsWith(VISITES) || !existsSync(fichier) || !statSync(fichier).isFile()) return suite();
        reponse.setHeader('Content-Type', TYPES[extname(fichier)] ?? 'application/octet-stream');
        createReadStream(fichier).pipe(reponse);
      });
    },
    // La politique de contenu n'est posée qu'au build : en développement, Vite injecte ses styles dans la page.
    transformIndexHtml: {
      order: 'post',
      handler(html, contexte) {
        if (contexte.server) return html;
        const politique = "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'";
        return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${politique}" />`);
      },
    },
    closeBundle() {
      cpSync(VISITES, resolve(import.meta.dirname, 'dist/visites'), { recursive: true });
    },
  };
}

// base relative : le dossier dist/ s'ouvre depuis n'importe quel chemin, d'une borne comme d'un hébergement.
export default defineConfig({
  base: './',
  plugins: [react(), visites()],
  server: { port: 5184, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5184, strictPort: true, host: '127.0.0.1' },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'] },
});
