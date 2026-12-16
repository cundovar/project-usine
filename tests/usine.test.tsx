// La visite livrée, jouée par le lecteur : image entière, actions en liste, fondu, fiches et retour au présent.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Visite } from '../src/lecteur/Visite';
import { passage } from '../src/lecteur/passage';
import { fetchDepuis } from './lire';

const ID = 'une-usine-deux-generations';
const DOSSIER = resolve(import.meta.dirname, '..', 'visites', ID);

beforeEach(() => {
  vi.stubGlobal('fetch', fetchDepuis({ [`visites/${ID}`]: DOSSIER }, { defaut: ID, visites: [ID] }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  window.location.hash = '';
  passage.fondu = false;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const suivre = () => fireEvent(window, new HashChangeEvent('hashchange'));
const actions = () => within(screen.getByRole('navigation', { name: 'Actions' }));
const aller = async (fragment: string, titre: string) => {
  window.location.hash = fragment;
  suivre();
  await screen.findByRole('heading', { name: titre });
};

describe('une usine, deux générations', () => {
  it('ouvre sur le portail, avec son époque, ses répliques et ses actions en liste', async () => {
    render(<Visite />);
    expect(await screen.findByRole('heading', { name: 'Le portail' })).toBeTruthy();
    expect(screen.getByText('Aujourd’hui')).toBeTruthy();
    expect(screen.getByText(/C’était ici que tu travaillais/)).toBeTruthy();
    expect(screen.getByText(/Tu vois ce portail/)).toBeTruthy();
    expect(actions().getByRole('button', { name: 'Passer le portail' })).toBeTruthy();
    expect(actions().getByRole('button', { name: 'Découvrir le bâti industriel' })).toBeTruthy();
    expect(actions().queryByRole('button', { name: 'Précédent' })).toBeNull();
    expect(screen.getByText('Décor : Illustration générée par IA')).toBeTruthy();
  });

  it('fond le portail vers 1986 quand on le passe', async () => {
    const { container } = render(<Visite />);
    await screen.findByRole('heading', { name: 'Le portail' });
    fireEvent.click(actions().getByRole('button', { name: 'Passer le portail' }));
    const fondu = container.querySelector('.croise') as HTMLElement;
    expect(fondu.textContent).toBe('1986');
    expect(fondu.querySelector('img')?.getAttribute('src')).toBe(`visites/${ID}/medias/portail-1986.webp`);
    await waitFor(() => expect(window.location.hash).toBe(`#/${ID}/portail-1986`), { timeout: 4500 });
    suivre();
    expect(await screen.findByText(/on laissait les vélos dans la cour/)).toBeTruthy();
    expect(actions().getByRole('button', { name: 'Précédent' })).toBeTruthy();
  });

  it('avec le mouvement réduit, le passage est immédiat', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { container } = render(<Visite />);
    await screen.findByRole('heading', { name: 'Le portail' });
    fireEvent.click(actions().getByRole('button', { name: 'Passer le portail' }));
    expect(container.querySelector('.croise')).toBeNull();
    expect(window.location.hash).toBe(`#/${ID}/portail-1986`);
  });

  it('ouvre une fiche avec ses sources, la ferme par Échap et rend le focus au bouton de la liste', async () => {
    render(<Visite />);
    await aller(`#/${ID}/atelier`, 'L’atelier');
    const bouton = actions().getByRole('button', { name: 'Examiner le pied à coulisse' });
    fireEvent.click(bouton);
    suivre();
    const fiche = await screen.findByRole('dialog');
    expect(fiche.textContent).toContain('ma collègue me faisait recommencer');
    expect(fiche.textContent).toContain('Maquette — contenu non vérifié');
    const lien = within(fiche).getByRole('link', { name: /Science Museum Group/ });
    expect(lien.getAttribute('href')).toMatch(/^https:\/\/collection\.sciencemuseumgroup\.org\.uk\//);
    expect(lien.getAttribute('rel')).toBe('noopener noreferrer');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fermer la fiche' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    suivre();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(actions().getByRole('button', { name: 'Examiner le pied à coulisse' }));
  });

  it('montre la photo d’équipe en grand et revient au présent depuis la fiche, puis recommence', async () => {
    render(<Visite />);
    await aller(`#/${ID}/vestiaire`, 'Le vestiaire');
    fireEvent.click(actions().getByRole('button', { name: 'Ouvrir la photo d’équipe' }));
    suivre();
    const fiche = await screen.findByRole('dialog');
    const photo = within(fiche).getByRole('img');
    expect(photo.getAttribute('src')).toBe(`visites/${ID}/medias/photo-equipe.webp`);
    expect(fiche.textContent).toContain('Reconstitution fictive — équipe de l’atelier, 1986.');
    fireEvent.click(within(fiche).getByRole('button', { name: 'Revenir au présent' }));
    suivre();
    expect(window.location.hash).toBe(`#/${ID}/retour`);
    expect(await screen.findByText(/J’ai encore mon pied à coulisse à la maison/)).toBeTruthy();
    fireEvent.click(actions().getByRole('button', { name: 'Recommencer' }));
    suivre();
    expect(window.location.hash).toBe(`#/${ID}/portail-present`);
  });

  it('la vignette du vestiaire et le tirage agrandi sont le même fichier', async () => {
    const { container } = render(<Visite />);
    await aller(`#/${ID}/vestiaire`, 'Le vestiaire');
    const calques = [...container.querySelectorAll('img.calque')].map((i) => i.getAttribute('src'));
    expect(calques).toEqual([`visites/${ID}/medias/vestiaire.webp`, `visites/${ID}/medias/photo-equipe.webp`, `visites/${ID}/medias/vestiaire-banc.webp`]);
    expect(actions().getByRole('button', { name: 'Revenir au présent' })).toBeTruthy();
  });

  it('raconte le travail à l’usine comme un récit, les liens en fin de fiche', async () => {
    render(<Visite />);
    await aller(`#/${ID}/portail-1986`, 'Le portail');
    fireEvent.click(actions().getByRole('button', { name: 'Le travail à l’usine' }));
    suivre();
    const fiche = await screen.findByRole('dialog');
    expect(fiche.textContent).toContain('Fiction pédagogique');
    expect(fiche.textContent).toContain('Pour aller plus loin');
    expect(within(fiche).getAllByRole('link')).toHaveLength(1);
  });

  it('« Précédent » ramène à la scène d’avant, même après avoir ouvert et fermé une fiche', async () => {
    render(<Visite />);
    await aller(`#/${ID}/atelier`, 'L’atelier');
    fireEvent.click(actions().getByRole('button', { name: 'Examiner le pied à coulisse' }));
    suivre();
    await screen.findByRole('dialog');
    fireEvent.keyDown(window, { key: 'Escape' });
    suivre();
    fireEvent.click(actions().getByRole('button', { name: 'Précédent' }));
    suivre();
    expect(window.location.hash).toBe(`#/${ID}/portail-1986`);
    await screen.findByText(/on laissait les vélos dans la cour/);
    fireEvent.click(actions().getByRole('button', { name: 'Précédent' }));
    suivre();
    expect(window.location.hash).toBe(`#/${ID}/portail-present`);
  });
});
