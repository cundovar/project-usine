// Le contrat d'une visite : ce que les fichiers JSON peuvent dire, et rien d'autre. Les schémas de schemas/ en sont
// la forme vérifiable ; un test tient les deux d'accord sur la visite livrée.

/** D'où vient ce qu'on montre. Une image générée ne se présente jamais comme une archive. */
export type Nature =
  | 'archive_authentique'
  | 'archive_restauree'
  | 'reconstitution'
  | 'illustration_generee'
  | 'fiction_pedagogique';

/** Ce qu'on sait de ce qu'on montre. */
export type Certitude = 'documente' | 'probable' | 'hypothetique' | 'artistique';

/** Un point visé dans l'image : [x, y, zoom], x et y en fractions de l'image. */
export type Cadre = [number, number, number];

export type Forme =
  | { type: 'rect'; x: number; y: number; l: number; h: number }
  | { type: 'ellipse'; cx: number; cy: number; l: number; h: number }
  | { type: 'polygone'; points: [number, number][] };

/** Un passage tombe au noir, ou fond l'image suivante sur celle-ci quand les deux vues se ressemblent. */
export type Action = { type: 'fiche'; fiche: string } | { type: 'aller'; scene: string; transition?: 'noir' | 'fondu' };

/** Une parole de personnage : du dialogue, affiché en texte. */
export interface Replique {
  personnage: string;
  texte: string;
}

/** Un passage qui n'a pas de place dans l'image : il n'a que son bouton. */
export interface Sortie {
  libelle: string;
  scene: string;
}

export interface Zone {
  id: string;
  libelle: string;
  forme: Forme;
  cadrage?: Cadre;
  /** Le calque qui porte l'objet : la zone le suit quand la profondeur le déplace. */
  calque?: string;
  action: Action;
}

export interface Calque {
  id: string;
  ressource: string;
  /** 0, le plus loin ; 1, le plus près. */
  profondeur: number;
  /** Un calque avancé ou reculé est un peu agrandi autour de son ancre : il couvre ce que son déplacement découvrirait. */
  echelle?: number;
  ancre?: [number, number];
  /** Où poser l'image du calque quand elle ne couvre pas toute la scène : [x, y, largeur, hauteur], en fractions. */
  cadre?: [number, number, number, number];
  /** Dans son cadre, l'image est étirée, ou garde ses proportions et le couvre. */
  ajustement?: 'etirer' | 'couvrir';
}

export type Animation =
  | { type: 'particules'; zone: [number, number, number, number]; densite: number; vitesse: number }
  | { type: 'lumiere'; centre: [number, number]; rayon: number; variation: number; periode: number }
  | { type: 'oscillation'; calque: string; amplitude: number; periode: number };

/** Une ambiance fabriquée par le lecteur, sans fichier : un souffle d'air, plus ou moins fort, plus ou moins clair. */
export interface Son {
  id: string;
  type: 'souffle';
  volume: number;
  ton: number;
}

export interface Scene {
  schema: 'immersion/scene@1';
  id: string;
  titre: string;
  sous_titre?: string;
  description: string;
  reference: { largeur: number; hauteur: number };
  /** « entier » : l'image tient tout entière à l'écran, le récit et les actions dessous. Sinon elle couvre l'écran. */
  camera: { repos: Cadre; parallaxe: number; profondeur?: number; plan?: number; ajustement?: 'couvrir' | 'entier' };
  calques: Calque[];
  zones: Zone[];
  repliques?: Replique[];
  sorties?: Sortie[];
  /** La scène d'où l'on vient dans le récit : le bouton « Précédent » y ramène, même après un rechargement. */
  precedente?: string;
  animations: Animation[];
  sons: Son[];
  alternative_textuelle: string;
  validation: { etat: 'brouillon' | 'valide' };
}

export interface Valeur {
  libelle: string;
  valeur: number | null;
  unite: string;
  periode: string;
  source?: string | null;
}

export type Bloc =
  | { type: 'texte'; texte: string }
  | { type: 'archive'; ressource: string | null; legende?: string; alt?: string }
  | { type: 'replique'; personnage: string; texte: string }
  /** Des liens vers les notices : la seule adresse extérieure qu'une visite puisse porter, et rien n'en est chargé. */
  | { type: 'sources'; titre?: string; liens: { titre: string; url: string }[] }
  | { type: 'citation'; texte: string; auteur?: string }
  | { type: 'calcul'; operation: 'rapport'; libelle: string; numerateur: Valeur; denominateur: Valeur };

export interface Fiche {
  schema: 'immersion/fiche@1';
  id: string;
  rubrique: string;
  titre: string;
  question?: string;
  etat: 'maquette' | 'verifie';
  nature: Nature;
  certitude: Certitude;
  blocs: Bloc[];
  questions_preparees: { question: string; reponse: string | null }[];
  /** Les affirmations du dossier documentaire sur lesquelles la fiche s'appuie : une trace, que le lecteur n'affiche pas. */
  affirmations?: string[];
  /** Un passage proposé au bas de la fiche. */
  sortie?: Sortie;
}

export interface Ressource {
  fichier: string;
  nature: Nature;
  auteur: string;
  origine: string;
  licence: string;
  usage_commercial: 'oui' | 'non' | 'a_verifier';
  attribution: string;
  outil?: string;
  date?: string;
  note?: string;
}

export interface Credits {
  schema: 'immersion/credits@1';
  ressources: Record<string, Ressource>;
}

export interface Visite {
  schema: 'immersion/visite@1';
  id: string;
  titre: string;
  entree: string;
  scenes: string[];
  fiches: string[];
  theme?: { accent?: string };
}

/** Une visite entière, chargée et vérifiée. */
export interface Ensemble {
  visite: Visite;
  credits: Credits;
  scenes: Record<string, Scene>;
  fiches: Record<string, Fiche>;
}

export const NATURES: Record<Nature, string> = {
  archive_authentique: 'Archive authentique',
  archive_restauree: 'Archive restaurée',
  reconstitution: 'Reconstitution',
  illustration_generee: 'Illustration générée par IA',
  fiction_pedagogique: 'Fiction pédagogique',
};

export const CERTITUDES: Record<Certitude, string> = {
  documente: 'Documenté',
  probable: 'Probable',
  hypothetique: 'Hypothétique',
  artistique: 'Choix artistique',
};
