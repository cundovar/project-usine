// La caméra, en fonctions pures : l'image couvre l'écran, puis s'agrandit vers un cadre [x, y, zoom] sans jamais
// découvrir de vide sur les bords.
import type { Cadre } from './types';

export interface Taille {
  largeur: number;
  hauteur: number;
}

/** La place de l'image à l'écran, en pixels. */
export interface Vue {
  gauche: number;
  haut: number;
  largeur: number;
  hauteur: number;
}

export const adoucir = (t: number): number => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;

/**
 * La place de l'image quand la caméra vise `cadre`. `decalage` déplace la visée en pixels — le regard qui suit le
 * pointeur, ou la fiche ouverte qui prend un côté de l'écran — toujours dans la limite des bords de l'image.
 * `occupe` dit ce qu'un panneau opaque recouvre en bas de l'écran : l'image peut s'arrêter derrière lui, pour qu'un
 * objet du bas de l'image monte dans ce qui reste visible.
 */
export function vueDuCadre(image: Taille, cadre: Cadre, ecran: Taille, decalage = { x: 0, y: 0 }, occupe = { bas: 0 }): Vue {
  const [x, y, zoom] = cadre;
  const couvrir = Math.max(ecran.largeur / image.largeur, ecran.hauteur / image.hauteur);
  const echelle = couvrir * Math.max(1, zoom);
  const largeur = image.largeur * echelle;
  const hauteur = image.hauteur * echelle;
  const borner = (v: number, taille: number, cote: number) => Math.min(0, Math.max(cote - taille, v));
  return {
    gauche: borner(ecran.largeur / 2 - largeur * x + decalage.x, largeur, ecran.largeur),
    haut: borner((ecran.hauteur - occupe.bas) / 2 - hauteur * y + decalage.y, hauteur, ecran.hauteur - occupe.bas),
    largeur,
    hauteur,
  };
}

/** Entre deux vues, à `t` de 0 à 1. Deux vues sans vide n'en découvrent pas en chemin. */
export function entre(a: Vue, b: Vue, t: number): Vue {
  const u = adoucir(t);
  const m = (p: number, q: number) => p + (q - p) * u;
  return { gauche: m(a.gauche, b.gauche), haut: m(a.haut, b.haut), largeur: m(a.largeur, b.largeur), hauteur: m(a.hauteur, b.hauteur) };
}

/** La transformation CSS qui pose à cette vue une scène dessinée aux dimensions de `image`. */
export function transformation(vue: Vue, image: Taille): string {
  return `translate3d(${vue.gauche.toFixed(2)}px, ${vue.haut.toFixed(2)}px, 0) scale(${(vue.largeur / image.largeur).toFixed(5)})`;
}

/** Vrai si la vue couvre tout l'écran, au pixel près. */
export function couvre(vue: Vue, ecran: Taille): boolean {
  const e = 0.5;
  return vue.gauche <= e && vue.haut <= e && vue.gauche + vue.largeur >= ecran.largeur - e && vue.haut + vue.hauteur >= ecran.hauteur - e;
}
