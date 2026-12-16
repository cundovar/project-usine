// La profondeur : quand le regard bouge, ce qui est près glisse plus que ce qui est loin. Chaque calque se décale
// selon son écart au plan de netteté, en pixels de l'image de référence.
import type { Taille } from './camera';
import type { Scene } from './types';

export interface Point {
  x: number;
  y: number;
}

/** Au-delà, un calque découvrirait ce que son agrandissement ne couvre plus. */
const BORNE = 1.5;
/** Ce que pèse un déplacement de la caméra, en fraction de l'image, face au regard, de -1 à 1. */
const POIDS_CAMERA = 6;

/**
 * Le décalage d'un calque. `regard` va de -1 à 1 sur chaque axe ; `deplacement` est le chemin de la caméra depuis
 * son repos, en fractions de l'image. Un calque au plan de netteté ne bouge pas ; plus près, il va contre le regard.
 */
export function decalageCalque(profondeur: number, camera: Scene['camera'], regard: Point, deplacement: Point, image: Taille): Point {
  const amplitude = camera.profondeur ?? 0;
  const ecart = profondeur - (camera.plan ?? 0.5);
  const borner = (v: number) => Math.max(-BORNE, Math.min(BORNE, v));
  return {
    x: -borner(regard.x + deplacement.x * POIDS_CAMERA) * amplitude * ecart * image.largeur,
    y: -borner(regard.y + deplacement.y * POIDS_CAMERA) * amplitude * 0.6 * ecart * image.largeur,
  };
}

/** Le plus grand décalage qu'un calque puisse prendre, en pixels de référence : ce que son agrandissement doit couvrir. */
export function decalageMaximal(profondeur: number, camera: Scene['camera'], image: Taille): number {
  return BORNE * (camera.profondeur ?? 0) * Math.abs(profondeur - (camera.plan ?? 0.5)) * image.largeur;
}
