// La géométrie d'une zone, en fractions de l'image.
import type { Cadre, Forme } from './types';

export interface Boite {
  x: number;
  y: number;
  l: number;
  h: number;
}

export function boite(f: Forme): Boite {
  if (f.type === 'rect') return { x: f.x, y: f.y, l: f.l, h: f.h };
  if (f.type === 'ellipse') return { x: f.cx - f.l / 2, y: f.cy - f.h / 2, l: f.l, h: f.h };
  const xs = f.points.map((p) => p[0]);
  const ys = f.points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, l: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Le contour de la forme dans sa boîte, pour clip-path. */
export function decoupe(f: Forme): string {
  if (f.type === 'rect') return 'inset(0 round 4%)';
  if (f.type === 'ellipse') return 'ellipse(50% 50% at 50% 50%)';
  const b = boite(f);
  const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
  return `polygon(${f.points.map(([x, y]) => `${pct((x - b.x) / b.l)} ${pct((y - b.y) / b.h)}`).join(', ')})`;
}

/** Où regarder quand la zone ne dit pas son cadrage : son centre, d'un peu plus près. */
export function cadrageParDefaut(f: Forme): Cadre {
  const b = boite(f);
  return [b.x + b.l / 2, b.y + b.h / 2, 1.6];
}
