// Les animations sont des fonctions pures du temps : à la même seconde, la même image. La visite les lit à
// l'horloge ; un export vidéo les lira au numéro d'image.
import type { Animation } from './types';

type Particules = Extract<Animation, { type: 'particules' }>;
type Lumiere = Extract<Animation, { type: 'lumiere' }>;
type Oscillation = Extract<Animation, { type: 'oscillation' }>;

/** Un nombre entre 0 et 1, toujours le même pour la même graine. */
export function hasard(graine: number): number {
  const s = Math.sin(graine * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export interface Grain {
  x: number;
  y: number;
  rayon: number;
  opacite: number;
}

/** Le grain de poussière numéro `i` à la seconde `t`, en fractions de l'image : il dérive, monte un peu, scintille. */
export function grain(i: number, t: number, a: Particules): Grain {
  const [zx, zy, zl, zh] = a.zone;
  const boucler = (v: number) => v - Math.floor(v);
  const phase = hasard(i + 0.3) * 100;
  const lent = 0.4 + hasard(i + 0.7) * 0.6;
  const u = boucler(hasard(i) + t * a.vitesse * lent + 0.015 * Math.sin(t * 0.31 + phase));
  const v = boucler(hasard(i + 0.5) - t * a.vitesse * 0.35 * lent + 0.02 * Math.sin(t * 0.23 + phase * 2));
  const bord = Math.min(u, 1 - u, v, 1 - v) * 6;
  return {
    x: zx + u * zl,
    y: zy + v * zh,
    rayon: 0.0006 + hasard(i + 0.9) * 0.0012,
    opacite: Math.min(1, bord) * (0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * (0.6 + lent) + phase))),
  };
}

/** L'éclat de la lumière à la seconde `t`, entre 0 et `variation` : un nuage qui passe, lentement. */
export function eclat(t: number, a: Lumiere): number {
  const onde = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / a.periode);
  const souffle = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / (a.periode * 0.37) + 1.3);
  return a.variation * (0.7 * onde + 0.3 * souffle);
}

/** L'angle, en degrés, d'un calque qui se balance : un linge dans un courant d'air, jamais deux fois pareil de suite. */
export function balancement(t: number, a: Oscillation): number {
  const tour = (2 * Math.PI * t) / a.periode;
  return a.amplitude * (0.7 * Math.sin(tour) + 0.3 * Math.sin(tour / 0.43 + 1));
}
