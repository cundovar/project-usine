// Ce que le schéma JSON ne sait pas dire : qu'une zone tient dans l'image, qu'une fiche citée existe, qu'une
// ressource a sa ligne au registre. Le lecteur refuse d'ouvrir une visite qui échoue ici.
import { cheminSur, nomSur } from './chemins';
import type { Cadre, Ensemble, Forme, Scene } from './types';

const dans = (v: number) => Number.isFinite(v) && v >= 0 && v <= 1;

function formeDansImage(f: Forme): boolean {
  if (f.type === 'rect') return dans(f.x) && dans(f.y) && f.l > 0 && f.h > 0 && dans(f.x + f.l) && dans(f.y + f.h);
  if (f.type === 'ellipse') return f.l > 0 && f.h > 0 && dans(f.cx - f.l / 2) && dans(f.cx + f.l / 2) && dans(f.cy - f.h / 2) && dans(f.cy + f.h / 2);
  return f.points.length >= 3 && f.points.every(([x, y]) => dans(x) && dans(y));
}

/** Un lien de source : une adresse https bien formée, et rien d'autre. */
export function lienSur(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:' && !/[\s"'<>]/.test(url);
  } catch {
    return false;
  }
}

const cadreValable = ([x, y, zoom]: Cadre) => dans(x) && dans(y) && zoom >= 1 && zoom <= 4;

export function erreursScene(scene: Scene): string[] {
  const e: string[] = [];
  const ou = `scène ${scene.id}`;
  if (scene.schema !== 'immersion/scene@1') e.push(`${ou} : schéma inconnu`);
  if (!(scene.reference.largeur > 0 && scene.reference.hauteur > 0)) e.push(`${ou} : dimensions de référence invalides`);
  if (!cadreValable(scene.camera.repos)) e.push(`${ou} : caméra au repos hors de l'image`);
  if (scene.calques.length === 0) e.push(`${ou} : aucun calque`);
  const vus = new Set<string>();
  const calques = new Set(scene.calques.map((c) => c.id));
  for (const z of scene.zones) {
    if (vus.has(z.id)) e.push(`${ou} : zone ${z.id} en double`);
    vus.add(z.id);
    if (!formeDansImage(z.forme)) e.push(`${ou} : zone ${z.id} hors de l'image`);
    if (z.cadrage && !cadreValable(z.cadrage)) e.push(`${ou} : cadrage de ${z.id} hors de l'image`);
    if (z.calque && !calques.has(z.calque)) e.push(`${ou} : calque ${z.calque} de la zone ${z.id} absent`);
  }
  for (const c of scene.calques) {
    if (c.echelle !== undefined && !(c.echelle >= 1 && c.echelle <= 1.25)) e.push(`${ou} : agrandissement du calque ${c.id} hors bornes`);
    if (c.cadre && !(c.cadre[2] > 0 && c.cadre[3] > 0 && dans(c.cadre[0] + c.cadre[2] - 1e-4) && dans(c.cadre[1] + c.cadre[3] - 1e-4))) e.push(`${ou} : cadre du calque ${c.id} hors de l'image`);
    if (c.ancre && !(dans(c.ancre[0]) && dans(c.ancre[1]))) e.push(`${ou} : ancre du calque ${c.id} hors de l'image`);
  }
  for (const a of scene.animations) {
    if (a.type === 'particules' && !(a.densite >= 0 && a.densite <= 300)) e.push(`${ou} : densité de particules hors bornes`);
    if (a.type === 'oscillation' && !calques.has(a.calque)) e.push(`${ou} : calque ${a.calque} à balancer absent`);
    if (a.type === 'oscillation' && !(a.amplitude >= 0 && a.amplitude <= 5 && a.periode > 0)) e.push(`${ou} : balancement hors bornes`);
    if (a.type === 'lumiere' && !(a.variation >= 0 && a.variation <= 0.5 && a.periode > 0)) e.push(`${ou} : lumière hors bornes`);
  }
  return e;
}

export function erreursEnsemble({ visite, credits, scenes, fiches }: Ensemble): string[] {
  const e: string[] = [];
  if (visite.schema !== 'immersion/visite@1') e.push('visite : schéma inconnu');
  if (!nomSur(visite.id)) e.push('visite : identifiant refusé');
  if (!scenes[visite.entree]) e.push(`visite : scène d'entrée ${visite.entree} absente`);
  for (const [id, r] of Object.entries(credits.ressources)) {
    if (!cheminSur(r.fichier)) e.push(`crédits : chemin refusé pour ${id}`);
    if (!r.licence.trim()) e.push(`crédits : ${id} sans licence`);
  }
  for (const scene of Object.values(scenes)) {
    e.push(...erreursScene(scene));
    for (const c of scene.calques) {
      if (!credits.ressources[c.ressource]) e.push(`scène ${scene.id} : ressource ${c.ressource} absente du registre`);
    }
    for (const z of scene.zones) {
      if (z.action.type === 'fiche' && !fiches[z.action.fiche]) e.push(`scène ${scene.id} : fiche ${z.action.fiche} absente`);
      if (z.action.type === 'aller' && !scenes[z.action.scene]) e.push(`scène ${scene.id} : destination ${z.action.scene} absente`);
    }
    if (scene.precedente && !scenes[scene.precedente]) e.push(`scène ${scene.id} : scène précédente ${scene.precedente} absente`);
    for (const s of scene.sorties ?? []) {
      if (!scenes[s.scene]) e.push(`scène ${scene.id} : destination ${s.scene} absente`);
    }
  }
  for (const fiche of Object.values(fiches)) {
    if (fiche.schema !== 'immersion/fiche@1') e.push(`fiche ${fiche.id} : schéma inconnu`);
    if (fiche.sortie && !scenes[fiche.sortie.scene]) e.push(`fiche ${fiche.id} : destination ${fiche.sortie.scene} absente`);
    for (const b of fiche.blocs) {
      if (b.type === 'sources' && !b.liens.every((l) => lienSur(l.url))) e.push(`fiche ${fiche.id} : lien de source refusé`);
      if (b.type === 'archive' && b.ressource !== null && !credits.ressources[b.ressource]) {
        e.push(`fiche ${fiche.id} : ressource ${b.ressource} absente du registre`);
      }
    }
  }
  return e;
}
