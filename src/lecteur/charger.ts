// Lire une visite : ses fichiers JSON, à côté de la page, puis la vérifier avant de rien montrer.
import { adresse, nomSur } from '../noyau/chemins';
import type { Credits, Ensemble, Fiche, Scene, Visite } from '../noyau/types';
import { erreursEnsemble } from '../noyau/valider';

async function lire<T>(url: string): Promise<T> {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`Fichier introuvable : ${url}`);
  return (await reponse.json()) as T;
}

export async function visiteParDefaut(): Promise<string> {
  const defaut = (await lire<{ defaut: string }>('visites/index.json')).defaut;
  if (!nomSur(defaut)) throw new Error('Visite par défaut refusée');
  return defaut;
}

export async function chargerVisite(id: string): Promise<Ensemble> {
  const visite = await lire<Visite>(adresse(id, 'visite.json'));
  const [credits, scenes, fiches] = await Promise.all([
    lire<Credits>(adresse(id, 'credits.json')),
    Promise.all(visite.scenes.map((s) => lire<Scene>(adresse(id, `scenes/${s}.json`)))),
    Promise.all(visite.fiches.map((f) => lire<Fiche>(adresse(id, `fiches/${f}.json`)))),
  ]);
  const ensemble: Ensemble = {
    visite,
    credits,
    scenes: Object.fromEntries(scenes.map((s) => [s.id, s])),
    fiches: Object.fromEntries(fiches.map((f) => [f.id, f])),
  };
  const erreurs = erreursEnsemble(ensemble);
  if (erreurs.length > 0) throw new Error(`Visite refusée : ${erreurs.join(' ; ')}`);
  return ensemble;
}
