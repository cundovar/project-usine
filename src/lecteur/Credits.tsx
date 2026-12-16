// Le registre de provenance, tel qu'il est écrit : rien n'y est déduit.
import type { CSSProperties } from 'react';
import { NATURES, type Ensemble } from '../noyau/types';

const USAGE = { oui: 'oui', non: 'non', a_verifier: 'à vérifier' } as const;

export function Credits({ ensemble, style }: { ensemble: Ensemble; style?: CSSProperties }) {
  return (
    <main className="page" style={style}>
      <a href={`#/${ensemble.visite.id}`}>← Revenir à la visite</a>
      <h1>Crédits et provenance</h1>
      {Object.entries(ensemble.credits.ressources).map(([id, r]) => (
        <article key={id} className="page-fiche">
          <h3>{r.attribution}</h3>
          <dl>
            <dt>Nature</dt>
            <dd>{NATURES[r.nature]}</dd>
            <dt>Auteur</dt>
            <dd>{r.auteur}</dd>
            <dt>Origine</dt>
            <dd>{r.origine}</dd>
            {r.outil && (
              <>
                <dt>Outil</dt>
                <dd>{r.outil}</dd>
              </>
            )}
            <dt>Licence</dt>
            <dd>{r.licence}</dd>
            <dt>Usage commercial</dt>
            <dd>{USAGE[r.usage_commercial]}</dd>
            {r.note && (
              <>
                <dt>Note</dt>
                <dd>{r.note}</dd>
              </>
            )}
          </dl>
        </article>
      ))}
    </main>
  );
}
