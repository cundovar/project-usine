// Une visite ne désigne que ses propres fichiers : un chemin relatif simple, jamais une adresse, jamais « .. ».

const SUR = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/;
const NOM = /^[a-z0-9][a-z0-9-]*$/;

export const cheminSur = (chemin: string): boolean => SUR.test(chemin) && !chemin.includes('..');
export const nomSur = (nom: string): boolean => NOM.test(nom);

/** L'adresse d'un fichier de la visite, relative à la page : le dossier s'ouvre depuis n'importe quel chemin. */
export function adresse(visite: string, chemin: string): string {
  if (!nomSur(visite) || !cheminSur(chemin)) throw new Error(`Chemin refusé : ${visite}/${chemin}`);
  return `visites/${visite}/${chemin}`;
}
