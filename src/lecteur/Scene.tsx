// Une scène : ses calques, la caméra qui les parcourt, les zones qu'on peut ouvrir, la poussière et la lumière.
// Tout mouvement est posé à la main, une fois par image, à partir des fonctions pures du noyau.
import { useEffect, useRef, useState } from 'react';
import { entre, transformation, vueDuCadre, type Vue } from '../noyau/camera';
import { adresse } from '../noyau/chemins';
import { boite, cadrageParDefaut, decoupe } from '../noyau/formes';
import { decalageCalque, type Point } from '../noyau/profondeur';
import { balancement, eclat, grain } from '../noyau/temps';
import { NATURES, type Cadre, type Calque, type Ensemble, type Scene as DonneesScene, type Zone } from '../noyau/types';
import { Fiche, Replique } from './Fiche';
import { passage } from './passage';

const DUREE = 1100;
const DUREE_DEPART = 1300;
const DUREE_ARRIVEE = 1600;
/** Le fondu, puis l'image suivante tenue un moment avec son époque : le temps de la lire. */
const DUREE_FONDU = 2800;
const ETROIT = 820;
const SEUIL_GLISSER = 6;
/** La part de la hauteur que la fiche occupe sur un écran étroit : la même que dans theme.css. */
const PART_FICHE = 0.56;
/** La poussière flotte en avant de tout. */
const PROFONDEUR_POUSSIERE = 0.95;

interface Props {
  ensemble: Ensemble;
  scene: DonneesScene;
  zoneOuverte: string | null;
  surZone: (zone: string | null) => void;
  surScene: (scene: string) => void;
}

const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
const px = (d: Point) => `translate3d(${d.x.toFixed(2)}px, ${d.y.toFixed(2)}px, 0)`;

/** N'écrit un style que s'il change : une scène immobile ne se redessine pas. */
const dernier = new WeakMap<HTMLElement, Record<string, string>>();
function poser(el: HTMLElement, propriete: 'transform' | 'opacity', valeur: string): void {
  const connu = dernier.get(el) ?? {};
  if (connu[propriete] === valeur) return;
  connu[propriete] = valeur;
  dernier.set(el, connu);
  el.style[propriete] = valeur;
}

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Où poser l'image d'un calque, et autour de quel point elle s'agrandit ou se balance : son ancre, dite dans l'image entière. */
function placeDuCalque(c: Calque): React.CSSProperties {
  const [x, y, l, h] = c.cadre ?? [0, 0, 1, 1];
  const [ax, ay] = c.ancre ?? [x + l / 2, y + h / 2];
  const ajuste = c.ajustement === 'couvrir' ? { objectFit: 'cover' as const } : {};
  return { left: pct(x), top: pct(y), width: pct(l), height: pct(h), transformOrigin: `${pct((ax - x) / l)} ${pct((ay - y) / h)}`, ...ajuste };
}

/** L'image du calque le plus reculé d'une scène : ce qu'on en voit d'abord. */
function fichierDuFond(ensemble: Ensemble, scene: string): string | null {
  const fond = [...(ensemble.scenes[scene]?.calques ?? [])].sort((a, b) => a.profondeur - b.profondeur)[0];
  const r = fond ? ensemble.credits.ressources[fond.ressource] : undefined;
  return r ? adresse(ensemble.visite.id, r.fichier) : null;
}

export function Scene({ ensemble, scene, zoneOuverte, surZone, surScene }: Props) {
  const cadre = useRef<HTMLDivElement>(null);
  const plateau = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const lumiere = useRef<HTMLDivElement>(null);
  const fondu = useRef<HTMLDivElement>(null);
  const calques = useRef(new Map<string, HTMLImageElement>());
  const boutons = useRef(new Map<string, HTMLButtonElement>());
  const actions = useRef(new Map<string, HTMLButtonElement>());
  const [croise, setCroise] = useState<Zone | null>(null);
  // Arrivée par un fondu : le noir est déjà levé.
  const [fondue] = useState(() => passage.fondu);
  const entier = scene.camera.ajustement === 'entier';
  const precedente = useRef<string | null>(null);
  const partir = useRef(surScene);
  const mouvement = useRef({
    zone: zoneOuverte,
    depart: null as Zone | null,
    parti: false,
    pointeur: { x: 0, y: 0 },
    lisse: { x: 0, y: 0 },
    pan: { x: 0, y: 0 },
    appui: null as Point | null,
    glisse: false,
    de: null as Vue | null,
    courante: null as Vue | null,
    debut: 0,
    duree: DUREE_ARRIVEE,
    naissance: 0,
  });

  useEffect(() => {
    partir.current = surScene;
  }, [surScene]);

  // La caméra repart de là où elle est, vers la zone ouverte ou vers le repos.
  useEffect(() => {
    const m = mouvement.current;
    m.zone = zoneOuverte;
    if (m.courante) {
      m.de = m.courante;
      m.debut = performance.now();
      m.duree = DUREE;
    }
    // Le focus revient au bouton qui a ouvert la fiche : celui de la liste quand elle existe, sinon celui de l'image.
    if (precedente.current && !zoneOuverte) (actions.current.get(precedente.current) ?? boutons.current.get(precedente.current))?.focus();
    precedente.current = zoneOuverte;
  }, [zoneOuverte]);

  useEffect(() => {
    const sansMouvement = calme();
    const image = scene.reference;
    const [reposX, reposY, reposZoom] = scene.camera.repos;
    const particules = scene.animations.find((a) => a.type === 'particules');
    const lueur = scene.animations.find((a) => a.type === 'lumiere');
    const balances = scene.animations.filter((a) => a.type === 'oscillation');
    const dessin = toile.current?.getContext('2d') ?? null;
    let suivante = 0;

    const pas = (maintenant: number) => {
      suivante = requestAnimationFrame(pas);
      const m = mouvement.current;
      const el = cadre.current;
      if (!el || !plateau.current || el.clientWidth === 0) return;
      const ecran = { largeur: el.clientWidth, hauteur: el.clientHeight };

      if (m.debut < 0) m.debut = maintenant;

      // On arrive d'un peu plus près, et le noir se lève.
      if (m.naissance === 0) {
        const dejaLa = passage.fondu;
        passage.fondu = false;
        m.naissance = dejaLa ? maintenant - 900 : maintenant;
        m.debut = maintenant;
        m.de = m.zone || sansMouvement || dejaLa ? null : vueDuCadre(image, [reposX, reposY, Math.min(4, reposZoom * 1.14)], ecran);
      }

      if (!sansMouvement) {
        m.lisse.x += (m.pointeur.x - m.lisse.x) * 0.05;
        m.lisse.y += (m.pointeur.y - m.lisse.y) * 0.05;
      }
      const regard = { x: -m.lisse.x * scene.camera.parallaxe * ecran.largeur, y: -m.lisse.y * scene.camera.parallaxe * ecran.hauteur };
      const zone = m.depart ?? scene.zones.find((z) => z.id === m.zone);

      let vers: Vue;
      if (m.depart) {
        const [x, y, zoom] = m.depart.cadrage ?? cadrageParDefaut(m.depart.forme);
        vers = vueDuCadre(image, [x, y, Math.max(zoom, 2.4)] as Cadre, ecran);
      } else if (zone) {
        // La fiche prend un côté de l'écran — le bas sur un écran étroit : l'objet se place au milieu de ce qui reste.
        const etroit = ecran.largeur < ETROIT;
        const cote = etroit ? 0 : -Math.min(460, ecran.largeur * 0.4) / 2;
        // Image entière : sur un écran étroit, la fiche monte du bas de la page, pas de la scène.
        const occupe = { bas: etroit && !entier ? ecran.hauteur * PART_FICHE : 0 };
        vers = vueDuCadre(image, zone.cadrage ?? cadrageParDefaut(zone.forme), ecran, { x: cote + regard.x * 0.4, y: regard.y * 0.4 }, occupe);
      } else {
        const repos = vueDuCadre(image, scene.camera.repos, ecran);
        const libre = { x: (repos.largeur - ecran.largeur) / 2, y: (repos.hauteur - ecran.hauteur) / 2 };
        m.pan.x = Math.max(-libre.x, Math.min(libre.x, m.pan.x));
        m.pan.y = Math.max(-libre.y, Math.min(libre.y, m.pan.y));
        vers = vueDuCadre(image, scene.camera.repos, ecran, { x: m.pan.x + regard.x, y: m.pan.y + regard.y });
      }

      const t = sansMouvement ? 1 : (maintenant - m.debut) / m.duree;
      const vue = m.de && t < 1 ? entre(m.de, vers, t) : vers;
      m.courante = vue;
      poser(plateau.current, 'transform', transformation(vue, image));
      const echelle = (vue.largeur / image.largeur).toFixed(3);
      if (plateau.current.style.getPropertyValue('--echelle') !== echelle) plateau.current.style.setProperty('--echelle', echelle);

      if (fondu.current) {
        const leve = sansMouvement ? 1 : Math.min(1, (maintenant - m.naissance) / 900);
        const tombe = m.depart ? Math.max(0, Math.min(1, (t - 0.4) / 0.55)) : 0;
        poser(fondu.current, 'opacity', Math.max(1 - leve, tombe).toFixed(2));
      }
      if (m.depart && t >= 1 && !m.parti && m.depart.action.type === 'aller') {
        m.parti = true;
        partir.current(m.depart.action.scene);
      }

      // La profondeur : chaque calque glisse selon son écart au plan de netteté.
      const secondes = sansMouvement ? 0 : maintenant / 1000;
      const deplacement = { x: (ecran.largeur / 2 - vue.gauche) / vue.largeur - reposX, y: (ecran.hauteur / 2 - vue.haut) / vue.hauteur - reposY };
      const oeil = sansMouvement ? { x: 0, y: 0 } : m.lisse;
      const decalages = new Map<string, Point>();
      for (const c of scene.calques) {
        const d = decalageCalque(c.profondeur, scene.camera, oeil, deplacement, image);
        decalages.set(c.id, d);
        const balance = balances.find((b) => b.calque === c.id);
        const angle = balance ? ` rotate(${balancement(secondes, balance).toFixed(3)}deg)` : '';
        const img = calques.current.get(c.id);
        if (img) poser(img, 'transform', `${px(d)} scale(${c.echelle ?? 1})${angle}`);
      }
      for (const z of scene.zones) {
        const d = z.calque ? decalages.get(z.calque) : undefined;
        const bouton = boutons.current.get(z.id);
        if (d && bouton) poser(bouton, 'transform', px(d));
      }

      if (lueur && lumiere.current) poser(lumiere.current, 'opacity', eclat(secondes, lueur).toFixed(2));
      if (particules && toile.current && dessin) {
        // La toile ne couvre que la zone de la poussière : ses grains s'y dessinent en fractions de cette zone.
        const [zx, zy, zl, zh] = particules.zone;
        const l = toile.current.width;
        const h = toile.current.height;
        poser(toile.current, 'transform', px(decalageCalque(PROFONDEUR_POUSSIERE, scene.camera, oeil, deplacement, image)));
        dessin.clearRect(0, 0, l, h);
        dessin.fillStyle = '#ffe9c4';
        for (let i = 0; i < particules.densite; i++) {
          const g = grain(i, secondes, particules);
          dessin.globalAlpha = g.opacite;
          dessin.beginPath();
          dessin.arc(((g.x - zx) / zl) * l, ((g.y - zy) / zh) * h, g.rayon * image.largeur, 0, 2 * Math.PI);
          dessin.fill();
        }
      }
    };
    suivante = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(suivante);
  }, [scene, entier]);

  // L'image d'un fondu est demandée d'avance : elle est là quand on la fond.
  useEffect(() => {
    for (const z of scene.zones) {
      if (z.action.type !== 'aller' || z.action.transition !== 'fondu') continue;
      const fichier = fichierDuFond(ensemble, z.action.scene);
      if (fichier) new Image().src = fichier;
    }
  }, [scene, ensemble]);

  // Le fondu fini, la scène suivante prend la place de son image.
  useEffect(() => {
    if (croise?.action.type !== 'aller') return;
    const vers = croise.action.scene;
    const minuteur = window.setTimeout(() => {
      passage.fondu = true;
      partir.current(vers);
    }, DUREE_FONDU);
    return () => window.clearTimeout(minuteur);
  }, [croise]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mouvement.current.zone) surZone(null);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [surZone]);

  const bouger = (e: React.PointerEvent) => {
    const m = mouvement.current;
    const el = e.currentTarget;
    if (m.appui) {
      const dx = e.clientX - m.appui.x;
      const dy = e.clientY - m.appui.y;
      if (m.glisse || Math.hypot(dx, dy) > SEUIL_GLISSER) {
        m.glisse = true;
        if (!m.zone) {
          m.pan.x += dx;
          m.pan.y += dy;
        }
        m.appui = { x: e.clientX, y: e.clientY };
      }
    } else if (e.pointerType === 'mouse') {
      m.pointeur = { x: (e.clientX / el.clientWidth) * 2 - 1, y: (e.clientY / el.clientHeight) * 2 - 1 };
    }
  };

  /** `bouton` : l'action vient d'un bouton hors de l'image, où l'on ne glisse pas. */
  const agir = (zone: Zone, bouton = false) => {
    const m = mouvement.current;
    if ((m.glisse && !bouton) || m.depart || croise) return;
    if (zone.action.type === 'fiche') return surZone(zoneOuverte === zone.id ? null : zone.id);
    if (calme()) return surScene(zone.action.scene);
    // Deux vues qui se ressemblent : la suivante se fond sur celle-ci.
    if (zone.action.transition === 'fondu') return setCroise(zone);
    // La caméra s'avance vers le passage, le noir tombe, et la scène suivante prend la suite.
    m.depart = zone;
    m.de = m.courante;
    m.debut = -1;
    m.duree = DUREE_DEPART;
  };

  const ouverte = scene.zones.find((z) => z.id === zoneOuverte);
  const fiche = ouverte?.action.type === 'fiche' ? ensemble.fiches[ouverte.action.fiche] : undefined;
  const natures = [...new Set(scene.calques.map((c) => ensemble.credits.ressources[c.ressource]?.nature).filter((n) => n !== undefined))];
  const lueur = scene.animations.find((a) => a.type === 'lumiere');
  const poussiere = scene.animations.find((a) => a.type === 'particules');
  const passages = scene.zones.filter((z) => z.action.type === 'aller');
  const sorties = scene.sorties ?? [];
  const retour = scene.precedente;
  const suivante = croise?.action.type === 'aller' ? ensemble.scenes[croise.action.scene] : undefined;
  const imageSuivante = suivante ? fichierDuFond(ensemble, suivante.id) : null;

  const titre = (
    <header className="titre">
      <h1>{scene.titre}</h1>
      {scene.sous_titre && <p>{scene.sous_titre}</p>}
    </header>
  );
  const repliques = (scene.repliques ?? []).length > 0 && (
    <div className="repliques">
      {(scene.repliques ?? []).map((r, i) => (
        <Replique key={i} replique={r} />
      ))}
    </div>
  );
  const panneau = fiche && ouverte && <Fiche ensemble={ensemble} fiche={fiche} surFermer={() => surZone(null)} surSortie={surScene} />;

  const image = (
    <div
      ref={cadre}
      className="scene"
      style={entier ? ({ '--ratio': (scene.reference.largeur / scene.reference.hauteur).toFixed(4) } as React.CSSProperties) : undefined}
      onPointerDown={(e) => {
        mouvement.current.appui = { x: e.clientX, y: e.clientY };
        mouvement.current.glisse = false;
      }}
      onPointerMove={bouger}
      onPointerUp={() => (mouvement.current.appui = null)}
      onPointerCancel={() => (mouvement.current.appui = null)}
      onPointerLeave={() => {
        mouvement.current.appui = null;
        mouvement.current.pointeur = { x: 0, y: 0 };
      }}
    >
      <div
        ref={plateau}
        className="plateau"
        style={{ width: scene.reference.largeur, height: scene.reference.hauteur }}
        onClick={(e) => e.target === e.currentTarget && !mouvement.current.glisse && zoneOuverte && surZone(null)}
      >
        {[...scene.calques]
          .sort((a, b) => a.profondeur - b.profondeur)
          .map((c) => {
            const r = ensemble.credits.ressources[c.ressource];
            return r ? (
              <img
                key={c.id}
                ref={(el) => {
                  if (el) calques.current.set(c.id, el);
                  else calques.current.delete(c.id);
                }}
                className="calque"
                style={placeDuCalque(c)}
                src={adresse(ensemble.visite.id, r.fichier)}
                alt=""
                draggable={false}
              />
            ) : null;
          })}
        {lueur && (
          <div
            ref={lumiere}
            className="lumiere"
            style={{ background: `radial-gradient(ellipse ${pct(lueur.rayon)} ${pct(lueur.rayon * 1.3)} at ${pct(lueur.centre[0])} ${pct(lueur.centre[1])}, rgba(255, 220, 160, 0.9), rgba(255, 220, 160, 0) 100%)` }}
          />
        )}
        {poussiere && (
          <canvas
            ref={toile}
            className="poussiere"
            style={{ left: pct(poussiere.zone[0]), top: pct(poussiere.zone[1]), width: pct(poussiere.zone[2]), height: pct(poussiere.zone[3]) }}
            width={Math.round(poussiere.zone[2] * scene.reference.largeur)}
            height={Math.round(poussiere.zone[3] * scene.reference.hauteur)}
            aria-hidden="true"
          />
        )}
        {scene.zones.map((z) => {
          const b = boite(z.forme);
          return (
            <button
              key={z.id}
              ref={(el) => {
                if (el) boutons.current.set(z.id, el);
                else boutons.current.delete(z.id);
              }}
              type="button"
              className="zone"
              data-ouverte={zoneOuverte === z.id || undefined}
              data-passage={z.action.type === 'aller' || undefined}
              style={{ left: pct(b.x), top: pct(b.y), width: pct(b.l), height: pct(b.h) }}
              aria-label={z.libelle}
              aria-expanded={z.action.type === 'fiche' ? zoneOuverte === z.id : undefined}
              // Un passage a toujours son bouton dans la barre du bas : celui de l'image n'est qu'un raccourci à la souris.
              // Image entière : toutes les actions ont leur bouton dans la liste, sous l'image.
              aria-hidden={entier || z.action.type === 'aller' || undefined}
              tabIndex={entier || z.action.type === 'aller' ? -1 : undefined}
              onClick={() => agir(z)}
            >
              <span className="zone-forme" style={{ clipPath: decoupe(z.forme) }} />
              <span className="zone-repere" aria-hidden="true">
                <span className="zone-libelle">{z.libelle}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="voile" aria-hidden="true" />
      {!entier && titre}
      {!entier && !fiche && repliques}
      {!entier && passages.length + sorties.length + (retour ? 1 : 0) > 0 && !fiche && (
        <nav className="passages" aria-label="Passages" onPointerDown={(e) => e.stopPropagation()}>
          {passages.map((z) => (
            <button key={z.id} type="button" onClick={() => agir(z, true)}>
              {z.libelle}
            </button>
          ))}
          {sorties.map((s) => (
            <button key={s.libelle} type="button" onClick={() => surScene(s.scene)}>
              {s.libelle}
            </button>
          ))}
          {retour && (
            <button type="button" onClick={() => surScene(retour)}>
              Précédent
            </button>
          )}
        </nav>
      )}
      {natures.length > 0 && <p className="mention">Décor : {natures.map((n) => NATURES[n]).join(', ')}</p>}
      {!entier && panneau}
      {suivante && imageSuivante && (
        <div className="croise" aria-hidden="true" style={{ animationDuration: `${DUREE_FONDU}ms` }}>
          <img src={imageSuivante} alt="" draggable={false} />
          {suivante.sous_titre && <p>{suivante.sous_titre}</p>}
        </div>
      )}
      <div ref={fondu} className="fondu" style={fondue ? { opacity: 0 } : undefined} aria-hidden="true" />
    </div>
  );

  if (!entier) return image;

  // Image entière : le titre au-dessus, le récit et toutes les actions dessous, au clavier comme au doigt.
  return (
    <>
      {titre}
      {image}
      <section className="recit">
        {repliques}
        <nav className="actions" aria-label="Actions">
          {retour && (
            <button type="button" className="discret" onClick={() => surScene(retour)}>
              Précédent
            </button>
          )}
          {scene.zones.map((z) => (
            <button
              key={z.id}
              ref={(el) => {
                if (el) actions.current.set(z.id, el);
                else actions.current.delete(z.id);
              }}
              type="button"
              aria-expanded={z.action.type === 'fiche' ? zoneOuverte === z.id : undefined}
              onClick={() => agir(z, true)}
            >
              {z.libelle}
            </button>
          ))}
          {sorties.map((s) => (
            <button key={s.libelle} type="button" onClick={() => surScene(s.scene)}>
              {s.libelle}
            </button>
          ))}
        </nav>
      </section>
      {panneau}
    </>
  );
}
