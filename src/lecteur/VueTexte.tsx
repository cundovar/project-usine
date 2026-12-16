// La visite sans image : les mêmes fichiers, lus de haut en bas.
import type { CSSProperties } from 'react';
import type { Ensemble } from '../noyau/types';
import { CorpsFiche, Replique } from './Fiche';

export function VueTexte({ ensemble, style }: { ensemble: Ensemble; style?: CSSProperties }) {
  const { visite, scenes, fiches } = ensemble;
  return (
    <main className="page" style={style}>
      <a href={`#/${visite.id}`}>← Revenir à la visite</a>
      <h1>{visite.titre}</h1>
      {visite.scenes.map((id) => {
        const scene = scenes[id];
        if (!scene) return null;
        return (
          <section key={id}>
            <h2>{scene.sous_titre ?? scene.titre}</h2>
            <p>{scene.alternative_textuelle}</p>
            {(scene.repliques ?? []).map((r, i) => (
              <Replique key={i} replique={r} />
            ))}
            {scene.zones.map((z) => {
              const fiche = z.action.type === 'fiche' ? fiches[z.action.fiche] : undefined;
              return (
                <article key={z.id} className="page-fiche">
                  <h3>{z.libelle}</h3>
                  {fiche ? <CorpsFiche fiche={fiche} ensemble={ensemble} /> : <p>Passage vers une autre scène.</p>}
                </article>
              );
            })}
          </section>
        );
      })}
    </main>
  );
}
