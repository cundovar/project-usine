// Toute visite du dossier visites/ doit passer le schéma et les contrôles du noyau : le build en dépend.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import { erreursDossier, erreursVisite as verifier } from '../outils/verifier';
import type { Scene } from '../src/noyau/types';
import { decalageMaximal } from '../src/noyau/profondeur';
import { erreursEnsemble, erreursScene } from '../src/noyau/valider';
import { json, lireEnsemble } from './lire';

const RACINE = resolve(import.meta.dirname, '..');
const schema = (nom: string) => json<object>(join(RACINE, 'schemas', `${nom}.schema.json`));
const ajv = new Ajv({ allErrors: true });
const conforme = { visite: ajv.compile(schema('visite')), scene: ajv.compile(schema('scene')), fiche: ajv.compile(schema('fiche')), credits: ajv.compile(schema('credits')) };

const dossiers = readdirSync(join(RACINE, 'visites')).filter((d) => statSync(join(RACINE, 'visites', d)).isDirectory());

describe('visites livrées', () => {
  it.each(dossiers)('%s est conforme', (d) => {
    const e = lireEnsemble(join(RACINE, 'visites', d));
    expect(e.visite.id).toBe(d);
    expect(verifier(e)).toEqual([]);
  });

  it('la visite par défaut existe', () => {
    const index = json<{ defaut: string; visites: string[] }>(join(RACINE, 'visites', 'index.json'));
    expect(dossiers).toContain(index.defaut);
    expect(index.visites.sort()).toEqual([...dossiers].sort());
  });
});

describe('calques', () => {
  it.each(dossiers)('%s : derrière une ouverture, le calque du fond déborde', (d) => {
    for (const scene of Object.values(lireEnsemble(join(RACINE, 'visites', d)).scenes)) {
      if (scene.calques.length < 2 || !scene.camera.profondeur) continue;
      // Le calque le plus reculé n'a rien derrière lui : sans agrandissement, son glissement montrerait du noir.
      const fond = [...scene.calques].sort((a, b) => a.profondeur - b.profondeur)[0]!;
      // Un fond posé au plan de netteté ne glisse pas : il n'a rien à couvrir.
      if (decalageMaximal(fond.profondeur, scene.camera, scene.reference) === 0) continue;
      expect(fond.echelle ?? 1, `${scene.id}/${fond.id}`).toBeGreaterThan(1);
    }
  });
});

describe('ce que le contrat refuse', () => {
  const essai = () => lireEnsemble(join(RACINE, 'tests', 'essai'));
  const scene = (): Scene => essai().scenes.atelier as Scene;

  it('la visite d’essai est conforme', () => expect(verifier(essai())).toEqual([]));

  it('un champ inconnu', () => {
    expect(conforme.scene({ ...scene(), script: 'alert(1)' })).toBe(false);
    const s = scene();
    expect(conforme.scene({ ...s, zones: [{ ...s.zones[0], au_clic: 'x' }] })).toBe(false);
  });
  it('un type d’animation ou d’action hors liste', () => {
    expect(conforme.scene({ ...scene(), animations: [{ type: 'code', source: 'x' }] })).toBe(false);
    const s = scene();
    expect(conforme.scene({ ...s, zones: [{ ...s.zones[0], action: { type: 'ouvrir', url: 'https://exemple.org' } }] })).toBe(false);
  });
  it('une adresse ou une remontée dans le registre', () => {
    const c = essai().credits;
    const fond = c.ressources.fond!;
    for (const fichier of ['https://exemple.org/a.webp', '../a.webp', '/a.webp']) {
      expect(conforme.credits({ ...c, ressources: { fond: { ...fond, fichier } } })).toBe(false);
    }
  });
  it('une zone hors de l’image', () => {
    const s = scene();
    s.zones[0]!.forme = { type: 'rect', x: 0.9, y: 0.1, l: 0.3, h: 0.3 };
    expect(erreursScene(s)).toContain('scène atelier : zone etabli hors de l\'image');
  });
  it('un calque inconnu, pour une zone ou un balancement, et un agrandissement démesuré', () => {
    const s = scene();
    s.zones[0]!.calque = 'nulle-part';
    s.animations = [{ type: 'oscillation', calque: 'absent', amplitude: 1, periode: 5 }];
    s.calques[0]!.echelle = 2;
    s.calques[1]!.cadre = [0.6, 0.5, 0.6, 0.5];
    const erreurs = erreursScene(s).join('\n');
    expect(erreurs).toMatch(/calque nulle-part de la zone etabli absent/);
    expect(erreurs).toMatch(/calque absent à balancer absent/);
    expect(erreurs).toMatch(/agrandissement du calque fond hors bornes/);
    expect(erreurs).toMatch(/cadre du calque devant hors de l'image/);
    expect(conforme.scene({ ...scene(), sons: [{ id: 'x', type: 'fichier', url: 'https://exemple.org/a.mp3' }] })).toBe(false);
  });
  it('une fiche, une destination ou une ressource absente', () => {
    const e = essai();
    e.scenes.atelier!.zones.push({ id: 'trappe', libelle: 'Trappe', forme: { type: 'rect', x: 0.5, y: 0.5, l: 0.1, h: 0.1 }, action: { type: 'aller', scene: 'rue' } });
    e.scenes.atelier!.zones[0]!.action = { type: 'fiche', fiche: 'absente' };
    e.scenes.atelier!.calques[0]!.ressource = 'inconnue';
    const erreurs = erreursEnsemble(e).join('\n');
    expect(erreurs).toMatch(/fiche absente absente/);
    expect(erreurs).toMatch(/destination rue absente/);
    expect(erreurs).toMatch(/ressource inconnue absente du registre/);
  });
});

describe('répliques, sources et sorties', () => {
  const essai = () => lireEnsemble(join(RACINE, 'tests', 'essai'));
  const sources = (url: string) => ({ ...essai().fiches.etabli, blocs: [{ type: 'sources', liens: [{ titre: 'x', url }] }] });

  it('un lien de source est une adresse https, et rien d’autre', () => {
    expect(conforme.fiche(sources('https://exemple.org/notice'))).toBe(true);
    for (const url of ['http://exemple.org', 'javascript:alert(1)', '//exemple.org', 'https://exemple.org/a b', 'data:text/html,x']) {
      expect(conforme.fiche(sources(url)), url).toBe(false);
    }
    const e = essai();
    e.fiches.etabli!.blocs = [{ type: 'sources', liens: [{ titre: 'x', url: 'https://' }] }];
    expect(erreursEnsemble(e).join('\n')).toMatch(/fiche etabli : lien de source refusé/);
  });
  it('une sortie de scène ou de fiche mène à une scène qui existe', () => {
    const e = essai();
    e.scenes.atelier!.sorties = [{ libelle: 'Dehors', scene: 'rue' }];
    e.fiches.etabli!.sortie = { libelle: 'Dehors', scene: 'quai' };
    e.scenes.cour!.precedente = 'cave';
    const erreurs = erreursEnsemble(e).join('\n');
    expect(erreurs).toMatch(/scène atelier : destination rue absente/);
    expect(erreurs).toMatch(/fiche etabli : destination quai absente/);
    expect(erreurs).toMatch(/scène cour : scène précédente cave absente/);
  });
  it('une transition ou un ajustement hors liste', () => {
    const s = essai().scenes.atelier!;
    expect(conforme.scene({ ...s, zones: [{ ...s.zones[1], action: { type: 'aller', scene: 'cour', transition: 'fondu' } }] })).toBe(true);
    expect(conforme.scene({ ...s, zones: [{ ...s.zones[1], action: { type: 'aller', scene: 'cour', transition: 'volet' } }] })).toBe(false);
    expect(conforme.scene({ ...s, camera: { ...s.camera, ajustement: 'libre' } })).toBe(false);
    expect(conforme.scene({ ...s, repliques: [{ personnage: 'A', texte: 'B', voix: 'a.mp3' }] })).toBe(false);
  });
});

describe('le contrôle en ligne de commande', () => {
  it('accepte la visite d’essai et dit ce qui manque sur le disque', () => {
    const erreurs = erreursDossier(join(RACINE, 'tests', 'essai'));
    // La visite d'essai n'a pas ses images : le contrôle du disque le dit, et rien d'autre.
    expect(erreurs.length).toBeGreaterThan(0);
    expect(erreurs.every((e) => /^crédits : fichier de .+ absent$/.test(e))).toBe(true);
  });
  it('refuse un dossier qui n’est pas une visite', () => {
    expect(erreursDossier(join(RACINE, 'schemas'))[0]).toMatch(/^visite illisible/);
  });
});

describe('le moteur ne connaît aucune visite', () => {
  const fichiers = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? fichiers(join(d, n)) : [join(d, n)]));
  it('aucun nom de visite ni de projet dans src/', () => {
    expect(existsSync(join(RACINE, 'src'))).toBe(true);
    for (const f of fichiers(join(RACINE, 'src'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/usine|1986|grand-père|belleville|marx/i);
    }
  });
});
