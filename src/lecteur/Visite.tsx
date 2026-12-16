// La visite : elle charge ses fichiers, puis montre la scène, la version texte ou les crédits selon l'adresse.
import { useEffect, useRef, useState } from 'react';
import type { Ensemble } from '../noyau/types';
import { chargerVisite, visiteParDefaut } from './charger';
import { Credits } from './Credits';
import { aller, useRoute } from './routeur';
import { Scene } from './Scene';
import { Ambiance, sonDisponible } from './son';
import { VueTexte } from './VueTexte';

type Etat = { ensemble: Ensemble } | { erreur: string } | null;

export function Visite() {
  const route = useRoute();
  const [etat, setEtat] = useState<Etat>(null);
  const [son, setSon] = useState(false);
  const ambiance = useRef<Ambiance | null>(null);
  const ensembleCharge = etat && 'ensemble' in etat ? etat.ensemble : null;
  const sceneCourante = ensembleCharge ? (ensembleCharge.scenes[route.vue ?? ''] ?? ensembleCharge.scenes[ensembleCharge.visite.entree]) : undefined;

  // L'ambiance suit la scène ; elle ne démarre qu'après le clic du visiteur sur « Son ».
  useEffect(() => {
    if (son) (ambiance.current ??= new Ambiance()).regler(sceneCourante?.sons ?? []);
    else ambiance.current?.couper();
  }, [son, sceneCourante]);

  useEffect(() => {
    let actif = true;
    (route.visite ? Promise.resolve(route.visite) : visiteParDefaut())
      .then(chargerVisite)
      .then((ensemble) => {
        if (!actif) return;
        document.title = ensemble.visite.titre;
        setEtat({ ensemble });
      })
      .catch((e: unknown) => actif && setEtat({ erreur: e instanceof Error ? e.message : 'Visite illisible' }));
    return () => {
      actif = false;
    };
  }, [route.visite]);

  if (etat === null) return <p className="attente">Chargement…</p>;
  if ('erreur' in etat) {
    return (
      <p className="attente" role="alert">
        {etat.erreur}
      </p>
    );
  }

  const { ensemble } = etat;
  const id = ensemble.visite.id;
  const accent = ensemble.visite.theme?.accent;
  const style = accent ? ({ '--accent': accent } as React.CSSProperties) : undefined;

  if (route.vue === 'texte') return <VueTexte ensemble={ensemble} style={style} />;
  if (route.vue === 'credits') return <Credits ensemble={ensemble} style={style} />;

  const scene = ensemble.scenes[route.vue ?? ''] ?? ensemble.scenes[ensemble.visite.entree];
  if (!scene) return null;
  const zone = scene.zones.some((z) => z.id === route.zone) ? route.zone : null;

  return (
    <div className="visite" style={style} data-entier={scene.camera.ajustement === 'entier' || undefined}>
      <Scene key={scene.id} ensemble={ensemble} scene={scene} zoneOuverte={zone} surZone={(z) => aller(id, scene.id, z)} surScene={(s) => aller(id, s)} />
      <nav className="menu" aria-label="Autres vues">
        {sonDisponible() && Object.values(ensemble.scenes).some((s) => s.sons.length > 0) && (
          <button type="button" aria-pressed={son} onClick={() => setSon(!son)}>
            {son ? 'Couper le son' : 'Activer le son'}
          </button>
        )}
        <a href={`#/${id}/texte`}>Version texte</a>
        <a href={`#/${id}/credits`}>Crédits</a>
      </nav>
    </div>
  );
}
