import { describe, expect, it } from 'vitest';
import { rapport } from '../src/noyau/calculs';
import { couvre, entre, vueDuCadre } from '../src/noyau/camera';
import { adresse, cheminSur } from '../src/noyau/chemins';
import { boite, decoupe } from '../src/noyau/formes';
import { decalageCalque, decalageMaximal } from '../src/noyau/profondeur';
import { balancement, eclat, grain } from '../src/noyau/temps';
import type { Valeur } from '../src/noyau/types';

const image = { largeur: 1672, hauteur: 941 };
const ecrans = [
  { largeur: 1920, hauteur: 1080 },
  { largeur: 390, hauteur: 844 },
  { largeur: 1024, hauteur: 1366 },
];

describe('caméra', () => {
  it('couvre toujours l’écran, au repos comme sur un détail au bord', () => {
    for (const ecran of ecrans) {
      for (const cadre of [[0.5, 0.5, 1], [0, 0, 2.2], [1, 1, 3], [0.38, 0.88, 2.2]] as [number, number, number][]) {
        expect(couvre(vueDuCadre(image, cadre, ecran), ecran)).toBe(true);
        expect(couvre(vueDuCadre(image, cadre, ecran, { x: -900, y: 700 }), ecran)).toBe(true);
      }
    }
  });

  it('amène le détail au centre quand les bords le permettent', () => {
    const ecran = ecrans[0]!;
    const vue = vueDuCadre(image, [0.5, 0.6, 2], ecran);
    expect(vue.gauche + vue.largeur * 0.5).toBeCloseTo(ecran.largeur / 2);
    expect(vue.haut + vue.hauteur * 0.6).toBeCloseTo(ecran.hauteur / 2);
  });

  it('monte un objet du bas au-dessus d’une fiche qui occupe le bas de l’écran', () => {
    const ecran = ecrans[1]!;
    const bas = ecran.hauteur * 0.56;
    const vue = vueDuCadre(image, [0.5, 0.86, 2], ecran, { x: 0, y: 0 }, { bas });
    expect(vue.haut + vue.hauteur * 0.86).toBeCloseTo((ecran.hauteur - bas) / 2);
    expect(couvre(vue, { largeur: ecran.largeur, hauteur: ecran.hauteur - bas })).toBe(true);
  });

  it('ne découvre pas de vide entre deux vues', () => {
    const ecran = ecrans[1]!;
    const a = vueDuCadre(image, [0.5, 0.5, 1], ecran);
    const b = vueDuCadre(image, [0.1, 0.9, 2.5], ecran);
    for (let t = 0; t <= 1; t += 0.05) expect(couvre(entre(a, b, t), ecran)).toBe(true);
    expect(entre(a, b, 0)).toEqual(a);
    expect(entre(a, b, 1).largeur).toBeCloseTo(b.largeur);
  });
});

describe('temps', () => {
  const poussiere = { type: 'particules' as const, zone: [0.2, 0.1, 0.5, 0.6] as [number, number, number, number], densite: 50, vitesse: 0.01 };
  it('rend la même image à la même seconde', () => {
    expect(grain(7, 12.5, poussiere)).toEqual(grain(7, 12.5, poussiere));
  });
  it('garde la poussière dans sa zone', () => {
    for (let i = 0; i < 50; i++) {
      for (const t of [0, 3.3, 97, 1234.5]) {
        const g = grain(i, t, poussiere);
        expect(g.x).toBeGreaterThanOrEqual(0.2);
        expect(g.x).toBeLessThanOrEqual(0.7);
        expect(g.y).toBeGreaterThanOrEqual(0.1);
        expect(g.y).toBeLessThanOrEqual(0.7);
        expect(g.opacite).toBeGreaterThanOrEqual(0);
        expect(g.opacite).toBeLessThanOrEqual(1);
      }
    }
  });
  it('borne l’éclat de la lumière', () => {
    const lumiere = { type: 'lumiere' as const, centre: [0.5, 0.2] as [number, number], rayon: 0.5, variation: 0.2, periode: 30 };
    for (let t = 0; t < 120; t += 1.7) {
      expect(eclat(t, lumiere)).toBeGreaterThanOrEqual(0);
      expect(eclat(t, lumiere)).toBeLessThanOrEqual(0.2 + 1e-9);
    }
  });
});

describe('profondeur', () => {
  const camera = { repos: [0.5, 0.5, 1] as [number, number, number], parallaxe: 0, profondeur: 0.02, plan: 0.4 };
  const nul = { x: 0, y: 0 };
  it('laisse immobile le plan de netteté, et tout calque quand le regard est au repos', () => {
    expect(decalageCalque(0.4, camera, { x: 1, y: -1 }, nul, image)).toEqual({ x: -0, y: 0 });
    expect(decalageCalque(0.9, camera, nul, nul, image).x).toBeCloseTo(0);
  });
  it('fait glisser le proche contre le regard et le lointain avec lui', () => {
    const regard = { x: 1, y: 0 };
    expect(decalageCalque(0.9, camera, regard, nul, image).x).toBeLessThan(0);
    expect(decalageCalque(0, camera, regard, nul, image).x).toBeGreaterThan(0);
    expect(Math.abs(decalageCalque(0.9, camera, regard, nul, image).x)).toBeGreaterThan(Math.abs(decalageCalque(0.6, camera, regard, nul, image).x));
  });
  it('ne dépasse jamais le décalage maximal, même caméra et regard au bout', () => {
    for (const p of [0, 0.45, 0.85, 1]) {
      const d = decalageCalque(p, camera, { x: 1, y: 1 }, { x: 0.5, y: 0.5 }, image);
      expect(Math.abs(d.x)).toBeLessThanOrEqual(decalageMaximal(p, camera, image) + 1e-9);
      expect(Math.abs(d.y)).toBeLessThanOrEqual(decalageMaximal(p, camera, image) + 1e-9);
    }
  });
  it('borne le balancement à son amplitude', () => {
    const linge = { type: 'oscillation' as const, calque: 'linge', amplitude: 0.9, periode: 6.5 };
    for (let t = 0; t < 60; t += 0.7) expect(Math.abs(balancement(t, linge))).toBeLessThanOrEqual(0.9 + 1e-9);
    expect(balancement(12, linge)).toBe(balancement(12, linge));
  });
});

describe('calculs', () => {
  const v = (valeur: number | null, unite = 'francs', periode = '1870', source: string | null = 'série'): Valeur => ({ libelle: 'x', valeur, unite, periode, source });
  it('calcule un rapport de valeurs comparables', () => {
    expect(rapport(v(1), v(4))).toEqual({ etat: 'calcule', valeur: 0.25 });
  });
  it('attend une valeur ou une source manquante', () => {
    expect(rapport(v(null), v(4)).etat).toBe('a_sourcer');
    expect(rapport(v(1, 'francs', '1870', null), v(4)).etat).toBe('a_sourcer');
  });
  it('refuse des unités ou des périodes différentes, et un dénominateur nul', () => {
    expect(rapport(v(1, 'centimes'), v(4)).etat).toBe('refuse');
    expect(rapport(v(1, 'francs', '1869'), v(4)).etat).toBe('refuse');
    expect(rapport(v(1), v(0)).etat).toBe('refuse');
  });
});

describe('chemins et formes', () => {
  it('refuse adresses, remontées et majuscules', () => {
    for (const c of ['https://exemple.org/a.webp', '//exemple.org/a', '../secret.json', 'medias/../x', '/etc/passwd', 'Medias/a.webp', '']) {
      expect(cheminSur(c)).toBe(false);
    }
    expect(cheminSur('medias/chambre.webp')).toBe(true);
    expect(() => adresse('essai', '../x')).toThrow();
    expect(() => adresse('../essai', 'visite.json')).toThrow();
    expect(adresse('essai', 'scenes/atelier.json')).toBe('visites/essai/scenes/atelier.json');
  });
  it('donne la boîte et le contour d’un polygone', () => {
    const f = { type: 'polygone' as const, points: [[0.1, 0.2], [0.5, 0.2], [0.3, 0.6]] as [number, number][] };
    const b = boite(f);
    expect(b.x).toBeCloseTo(0.1);
    expect(b.l).toBeCloseTo(0.4);
    expect(b.h).toBeCloseTo(0.4);
    expect(decoupe(f)).toBe('polygon(0.00% 0.00%, 100.00% 0.00%, 50.00% 100.00%)');
  });
});

describe('racine de lecture', () => {
  it('une visite se lit à côté de la page, jamais ailleurs', async () => {
    const { adresse } = await import('../src/noyau/chemins');
    expect(adresse('essai', 'scenes/atelier.json')).toBe('visites/essai/scenes/atelier.json');
    for (const refuse of ['../a.json', '/a.json', 'https://exemple.org/a.json']) {
      expect(() => adresse('essai', refuse), refuse).toThrow('Chemin refusé');
    }
  });
});
