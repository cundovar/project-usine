// L'adresse dit où l'on est : #/<visite>/<scène>/<zone>. « texte » et « credits » tiennent la place d'une scène.
import { useEffect, useState } from 'react';
import { nomSur } from '../noyau/chemins';

export interface Route {
  visite: string | null;
  vue: string | null;
  zone: string | null;
}

export function lireRoute(fragment: string): Route {
  const [visite, vue, zone] = fragment.replace(/^#\/?/, '').split('/').map((p) => (p && nomSur(p) ? p : null));
  return { visite: visite ?? null, vue: vue ?? null, zone: zone ?? null };
}

export function ecrireRoute(visite: string, vue?: string | null, zone?: string | null): string {
  return '#/' + [visite, vue, zone].filter(Boolean).join('/');
}

export function aller(visite: string, vue?: string | null, zone?: string | null): void {
  window.location.hash = ecrireRoute(visite, vue, zone);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => lireRoute(window.location.hash));
  useEffect(() => {
    const suivre = () => setRoute(lireRoute(window.location.hash));
    window.addEventListener('hashchange', suivre);
    return () => window.removeEventListener('hashchange', suivre);
  }, []);
  return route;
}
