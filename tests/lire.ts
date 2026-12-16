// Lire une visite depuis le disque, comme le lecteur la lit par le réseau.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Credits, Ensemble, Fiche, Scene, Visite } from '../src/noyau/types';

export const json = <T>(chemin: string): T => JSON.parse(readFileSync(chemin, 'utf8')) as T;

export function lireEnsemble(dossier: string): Ensemble {
  const visite = json<Visite>(join(dossier, 'visite.json'));
  const scenes = visite.scenes.map((s) => json<Scene>(join(dossier, 'scenes', `${s}.json`)));
  const fiches = visite.fiches.map((f) => json<Fiche>(join(dossier, 'fiches', `${f}.json`)));
  return {
    visite,
    credits: json<Credits>(join(dossier, 'credits.json')),
    scenes: Object.fromEntries(scenes.map((s) => [s.id, s])),
    fiches: Object.fromEntries(fiches.map((f) => [f.id, f])),
  };
}

/** Un fetch qui sert les fichiers de `racines` : { 'visites/essai': '/chemin/du/dossier' }. */
export function fetchDepuis(racines: Record<string, string>, index: object): typeof fetch {
  return (async (url: RequestInfo | URL) => {
    const u = String(url);
    if (u === 'visites/index.json') return new Response(JSON.stringify(index));
    for (const [prefixe, dossier] of Object.entries(racines)) {
      const fichier = join(dossier, u.slice(prefixe.length + 1));
      if (u.startsWith(prefixe + '/') && existsSync(fichier)) return new Response(readFileSync(fichier, 'utf8'));
    }
    return new Response('', { status: 404 });
  }) as typeof fetch;
}
