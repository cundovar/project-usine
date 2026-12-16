// Le lecteur lit une visite qu'il n'a jamais vue — celle de tests/essai — sans une ligne de code pour elle.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Visite } from '../src/lecteur/Visite';
import { fetchDepuis } from './lire';

const ESSAI = resolve(import.meta.dirname, 'essai');

beforeEach(() => {
  vi.stubGlobal('fetch', fetchDepuis({ 'visites/essai': ESSAI }, { defaut: 'essai', visites: ['essai'] }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  window.location.hash = '';
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const changerAdresse = (fragment: string) => {
  window.location.hash = fragment;
  fireEvent(window, new HashChangeEvent('hashchange'));
};

describe('lecteur', () => {
  it('montre la scène d’entrée, sa zone et la nature du décor', async () => {
    render(<Visite />);
    expect(await screen.findByRole('heading', { name: 'Un atelier' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'L\'établi' })).toBeTruthy();
    expect(screen.getByText('Décor : Archive authentique')).toBeTruthy();
    expect(document.title).toBe('Un atelier');
  });

  it('ouvre la fiche d’un clic, la referme par Échap et rend le focus à la zone', async () => {
    render(<Visite />);
    const zone = await screen.findByRole('button', { name: 'L\'établi' });
    fireEvent.click(zone);
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(window.location.hash).toBe('#/essai/atelier/etabli');
    const fiche = await screen.findByRole('dialog');
    expect(fiche.textContent).toContain('Un texte d\'essai.');
    expect(fiche.textContent).toContain('25');
    expect(fiche.textContent).toContain('Documenté');
    expect(fiche.textContent).not.toContain('Maquette');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fermer la fiche' }));

    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'L\'établi' }));
  });

  it('passe à une autre scène par une zone de passage, et en revient', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<Visite />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sortir dans la cour' }));
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(window.location.hash).toBe('#/essai/cour');
    expect(await screen.findByRole('heading', { name: 'La cour' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Rentrer' }));
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(await screen.findByRole('heading', { name: 'Un atelier' })).toBeTruthy();
  });

  it('donne la version texte et les crédits à partir des mêmes fichiers', async () => {
    render(<Visite />);
    await screen.findByRole('button', { name: 'L\'établi' });
    changerAdresse('#/essai/texte');
    expect(await screen.findByText('Un atelier avec un établi.')).toBeTruthy();
    expect(screen.getByText('Une question ?')).toBeTruthy();
    changerAdresse('#/essai/credits');
    expect(await screen.findByText('Domaine public')).toBeTruthy();
  });

  it('refuse d’ouvrir une visite absente', async () => {
    window.location.hash = '#/inconnue';
    render(<Visite />);
    expect((await screen.findByRole('alert')).textContent).toContain('introuvable');
  });
});

describe('répliques, sources et sorties', () => {
  it('montre les répliques de la scène et, dans la fiche, la source et la sortie', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<Visite />);
    expect(await screen.findByText(/Voilà mon établi/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'L\'établi' }));
    fireEvent(window, new HashChangeEvent('hashchange'));
    const fiche = await screen.findByRole('dialog');
    expect(fiche.textContent).toContain('Je le range chaque soir.');
    expect(screen.getByRole('link', { name: 'Une notice d\'essai' }).getAttribute('href')).toBe('https://exemple.org/notice');
    fireEvent.click(screen.getByRole('button', { name: 'Passer dans la cour' }));
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(await screen.findByRole('heading', { name: 'La cour' })).toBeTruthy();
  });

  it('une sortie de scène a son bouton dans la barre des passages', async () => {
    render(<Visite />);
    fireEvent.click(await screen.findByRole('button', { name: 'Aller dans la cour' }));
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(window.location.hash).toBe('#/essai/cour');
  });
});
