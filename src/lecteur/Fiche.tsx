// La fiche d'un objet : ce qu'on en sait, d'où on le sait, et ce qui n'est pas encore établi.
import { useEffect, useRef } from 'react';
import { rapport } from '../noyau/calculs';
import { adresse } from '../noyau/chemins';
import { CERTITUDES, NATURES, type Bloc, type Ensemble, type Fiche as DonneesFiche, type Replique as DonneesReplique, type Valeur } from '../noyau/types';
import { lienSur } from '../noyau/valider';

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const part = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 });

function LigneValeur({ v }: { v: Valeur }) {
  return (
    <li>
      {v.libelle} ({v.periode}) : {v.valeur === null ? 'à sourcer' : `${nombre.format(v.valeur)} ${v.unite}`}
      {v.source ? <span className="source"> — {v.source}</span> : null}
    </li>
  );
}

/** Une parole de personnage. Les guillemets disent que c'est du dialogue. */
export function Replique({ replique }: { replique: DonneesReplique }) {
  return (
    <p className="replique">
      <span className="personnage">{replique.personnage}</span> «&nbsp;{replique.texte}&nbsp;»
    </p>
  );
}

function BlocFiche({ bloc, ensemble }: { bloc: Bloc; ensemble: Ensemble }) {
  if (bloc.type === 'texte') return <p>{bloc.texte}</p>;
  if (bloc.type === 'replique') return <Replique replique={bloc} />;
  if (bloc.type === 'sources') {
    return (
      <section className="sources">
        <h3>{bloc.titre ?? 'Sources'}</h3>
        <ul>
          {bloc.liens.filter((l) => lienSur(l.url)).map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noopener noreferrer">
                {l.titre}
              </a>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (bloc.type === 'citation') {
    return (
      <blockquote>
        <p>{bloc.texte}</p>
        {bloc.auteur && <footer>{bloc.auteur}</footer>}
      </blockquote>
    );
  }
  if (bloc.type === 'archive') {
    const r = bloc.ressource ? ensemble.credits.ressources[bloc.ressource] : undefined;
    return (
      <figure className="archive">
        {r ? <img src={adresse(ensemble.visite.id, r.fichier)} alt={bloc.alt ?? bloc.legende ?? ''} /> : <div className="archive-vide">Document à venir</div>}
        <figcaption>
          {bloc.legende}
          {r && (
            <span className="source">
              {' '}
              {NATURES[r.nature]} — {r.attribution}
            </span>
          )}
        </figcaption>
      </figure>
    );
  }
  const resultat = rapport(bloc.numerateur, bloc.denominateur);
  return (
    <div className="calcul">
      <p className="calcul-libelle">{bloc.libelle}</p>
      <p className="calcul-valeur" data-etat={resultat.etat}>
        {resultat.etat === 'calcule' && part.format(resultat.valeur)}
        {resultat.etat === 'a_sourcer' && 'Donnée à sourcer'}
        {resultat.etat === 'refuse' && `Calcul refusé : ${resultat.motif}`}
      </p>
      <ul>
        <LigneValeur v={bloc.numerateur} />
        <LigneValeur v={bloc.denominateur} />
      </ul>
    </div>
  );
}

/** Le contenu d'une fiche, le même dans la scène et dans la version texte. */
export function CorpsFiche({ fiche, ensemble }: { fiche: DonneesFiche; ensemble: Ensemble }) {
  return (
    <>
      {fiche.question && <p className="fiche-question">{fiche.question}</p>}
      <p className="pastilles">
        <span>{NATURES[fiche.nature]}</span>
        <span>{CERTITUDES[fiche.certitude]}</span>
      </p>
      {fiche.etat === 'maquette' && <p className="bandeau">Maquette — contenu non vérifié</p>}
      {fiche.blocs.map((bloc, i) => (
        <BlocFiche key={i} bloc={bloc} ensemble={ensemble} />
      ))}
      {fiche.questions_preparees.length > 0 && (
        <section className="questions">
          <h3>Questions</h3>
          {fiche.questions_preparees.map((q) => (
            <details key={q.question}>
              <summary>{q.question}</summary>
              <p>{q.reponse ?? 'Réponse en préparation.'}</p>
            </details>
          ))}
        </section>
      )}
    </>
  );
}

interface Props {
  fiche: DonneesFiche;
  ensemble: Ensemble;
  surFermer: () => void;
  surSortie: (scene: string) => void;
}

export function Fiche({ fiche, ensemble, surFermer, surSortie }: Props) {
  const sortie = fiche.sortie;
  const fermer = useRef<HTMLButtonElement>(null);
  useEffect(() => fermer.current?.focus(), [fiche.id]);
  return (
    <aside className="fiche" role="dialog" aria-labelledby="fiche-titre" onPointerDown={(e) => e.stopPropagation()}>
      <button ref={fermer} type="button" className="fermer" onClick={surFermer} aria-label="Fermer la fiche">
        ×
      </button>
      <p className="rubrique">{fiche.rubrique}</p>
      <h2 id="fiche-titre">{fiche.titre}</h2>
      <CorpsFiche fiche={fiche} ensemble={ensemble} />
      {sortie && (
        <p className="fiche-sortie">
          <button type="button" onClick={() => surSortie(sortie.scene)}>
            {sortie.libelle}
          </button>
        </p>
      )}
    </aside>
  );
}
