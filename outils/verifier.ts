// Le contrôle d'une visite, en ligne de commande : les schémas, puis les contrôles du noyau. C'est le même que
// celui des tests et du lecteur ; l'application qui assemble une visite l'appelle au lieu de le récrire.
//
// Usage : node outils/dist/verifier.mjs DOSSIER   (construit par « npm run outil »)
// Sort avec le code 0 si la visite est conforme, 1 sinon, une erreur par ligne.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv';
import credits from '../schemas/credits.schema.json';
import fiche from '../schemas/fiche.schema.json';
import scene from '../schemas/scene.schema.json';
import visite from '../schemas/visite.schema.json';
import { cheminSur, nomSur } from '../src/noyau/chemins';
import type { Credits, Ensemble, Fiche, Scene, Visite } from '../src/noyau/types';
import { erreursEnsemble } from '../src/noyau/valider';

const ajv = new Ajv({ allErrors: true });
const conforme = { visite: ajv.compile(visite), scene: ajv.compile(scene), fiche: ajv.compile(fiche), credits: ajv.compile(credits) };

const json = <T>(chemin: string): T => JSON.parse(readFileSync(chemin, 'utf8')) as T;

export function lireEnsemble(dossier: string): Ensemble {
  const v = json<Visite>(join(dossier, 'visite.json'));
  const noms = [...(Array.isArray(v.scenes) ? v.scenes : []), ...(Array.isArray(v.fiches) ? v.fiches : [])];
  if (!noms.every((n) => typeof n === 'string' && nomSur(n))) throw new Error('visite : nom de scène ou de fiche refusé');
  const scenes = v.scenes.map((s) => json<Scene>(join(dossier, 'scenes', `${s}.json`)));
  const fiches = v.fiches.map((f) => json<Fiche>(join(dossier, 'fiches', `${f}.json`)));
  return {
    visite: v,
    credits: json<Credits>(join(dossier, 'credits.json')),
    scenes: Object.fromEntries(scenes.map((s) => [s.id, s])),
    fiches: Object.fromEntries(fiches.map((f) => [f.id, f])),
  };
}

/** Les erreurs d'une visite déjà lue : schémas d'abord, contrôles du noyau ensuite. */
export function erreursVisite(e: Ensemble): string[] {
  const erreurs: string[] = [];
  const passer = (nom: keyof typeof conforme, donnee: unknown, ou: string) => {
    if (!conforme[nom](donnee)) erreurs.push(`${ou} : ${ajv.errorsText(conforme[nom].errors)}`);
  };
  passer('visite', e.visite, 'visite');
  passer('credits', e.credits, 'crédits');
  Object.values(e.scenes).forEach((s) => passer('scene', s, `scène ${s.id}`));
  Object.values(e.fiches).forEach((f) => passer('fiche', f, `fiche ${f.id}`));
  // Les contrôles du noyau supposent la forme du schéma : ils ne passent que si elle est tenue.
  return erreurs.length > 0 ? erreurs : erreursEnsemble(e);
}

/** Les erreurs d'une visite sur le disque, fichiers des ressources compris. */
export function erreursDossier(dossier: string): string[] {
  let e: Ensemble;
  try {
    e = lireEnsemble(dossier);
  } catch (erreur) {
    return [`visite illisible : ${erreur instanceof Error ? erreur.message : String(erreur)}`];
  }
  const erreurs = erreursVisite(e);
  if (erreurs.length > 0) return erreurs;
  for (const [id, r] of Object.entries(e.credits.ressources)) {
    if (cheminSur(r.fichier) && !existsSync(join(dossier, r.fichier))) erreurs.push(`crédits : fichier de ${id} absent`);
  }
  return erreurs;
}

const dossier = process.argv[2];
if (process.argv[1]?.endsWith('verifier.mjs')) {
  const erreurs = dossier ? erreursDossier(dossier) : ['usage : verifier.mjs DOSSIER'];
  if (erreurs.length > 0) {
    console.log(erreurs.join('\n'));
    process.exit(1);
  }
  console.log('visite conforme');
}
