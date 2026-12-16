import { defineConfig } from 'vite';

// Le contrôle des visites en un seul fichier pour Node, dépendances comprises : l'application qui assemble une
// visite l'appelle sans rien installer d'autre (outils/dist/verifier.mjs).
export default defineConfig({
  ssr: { noExternal: true },
  build: { ssr: 'outils/verifier.ts', outDir: 'outils/dist', emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'verifier.mjs' } } },
});
