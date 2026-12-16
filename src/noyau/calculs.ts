// Les comparaisons chiffrées sont faites par du code, à partir de valeurs sourcées et comparables. Une fiche ne
// porte jamais un résultat écrit à la main.
import type { Valeur } from './types';

export type Resultat =
  | { etat: 'calcule'; valeur: number }
  | { etat: 'a_sourcer'; manque: string[] }
  | { etat: 'refuse'; motif: string };

/** Le rapport de deux grandeurs de même unité et de même période. */
export function rapport(numerateur: Valeur, denominateur: Valeur): Resultat {
  const manque = [numerateur, denominateur].filter((v) => v.valeur === null || !v.source).map((v) => v.libelle);
  if (manque.length > 0) return { etat: 'a_sourcer', manque };
  if (numerateur.unite !== denominateur.unite) {
    return { etat: 'refuse', motif: `unités différentes : ${numerateur.unite} et ${denominateur.unite}` };
  }
  if (numerateur.periode !== denominateur.periode) {
    return { etat: 'refuse', motif: `périodes différentes : ${numerateur.periode} et ${denominateur.periode}` };
  }
  if (denominateur.valeur === 0) return { etat: 'refuse', motif: 'dénominateur nul' };
  return { etat: 'calcule', valeur: (numerateur.valeur as number) / (denominateur.valeur as number) };
}
