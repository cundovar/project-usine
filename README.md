# Une usine, deux générations

*Dernière révision : 2026-12-16*

Une visite interactive en 2,5D, en français. Une petite-fille accompagne son grand-père devant l'ancienne usine de pièces métalliques où il travaillait. Passer le portail réveille un souvenir de 1986 : la cour ouverte, l'atelier, le pied à coulisse, le vestiaire et la photo de l'équipe. Puis la visite revient au présent.

**L'usine, les dialogues et les personnages sont fictifs.** Les cinq images sont générées. Deux fiches racontent, une explique le pied à coulisse ; des liens mènent à des notices du patrimoine industriel francilien. Les fiches restent marquées « Maquette — contenu non vérifié » tant qu'une personne ne les a pas relues.

Ce dépôt est indépendant. Le lecteur vient du prototype d'immersion de Marx Project, copié le 2026-12-16 puis adapté ; les deux copies évoluent séparément.

## Lancer

Il faut Node et npm. Aucun compte, aucun service extérieur.

```bash
npm ci
npm run dev        # http://127.0.0.1:5184
npm run types
npm run lint
npm test
npm run build      # vérifie les types et la visite, puis écrit dist/
npm run preview    # sert dist/ sur http://127.0.0.1:5184
npm run outil      # écrit outils/dist/verifier.mjs
node outils/dist/verifier.mjs visites/une-usine-deux-generations
```

`dist/` est un dossier statique : il se sert tel quel, depuis n'importe quel chemin, sans réseau. Les liens des fiches ouvrent les notices dans un nouvel onglet ; rien d'autre ne sort de la page.

## Ce qu'il y a

- `src/noyau/` — le contrat d'une visite et ses calculs, en fonctions pures : caméra, profondeur, formes, chemins, contrôles.
- `src/lecteur/` — le lecteur (React) : scène, fiche, version texte, crédits. Il ne connaît aucune visite ; un test le vérifie.
- `schemas/` — la forme vérifiable des fichiers d'une visite.
- `visites/une-usine-deux-generations/` — la visite : `visite.json`, cinq scènes, quatre fiches, `credits.json`, cinq images WebP.
- `tests/` — le noyau, le lecteur sur une visite d'essai, et la visite livrée jouée de bout en bout.

## Le contrat d'une visite

Une visite est un dossier de fichiers JSON. Les positions sont des fractions de l'image, de 0 à 1. Un champ inconnu, un chemin qui remonte, une adresse dans le registre des images, un type d'action hors liste sont refusés ; aucun code ne vient d'une visite.

Ce que ce dépôt a ajouté au contrat d'origine :

| Champ | Effet |
|---|---|
| `scene.repliques` et bloc de fiche `replique` | une parole de personnage, affichée en texte, entre guillemets |
| bloc de fiche `sources` | des liens `https` vers des notices ; la seule adresse extérieure admise |
| `scene.sorties` | un passage sans place dans l'image : il n'a que son bouton |
| `fiche.sortie` | un passage proposé au bas d'une fiche |
| `scene.precedente` | la scène d'où l'on vient dans le récit : le bouton « Précédent » y ramène |
| `action.transition: "fondu"` | l'image suivante, demandée d'avance, se fond sur celle-ci avec son époque ; immédiat si le visiteur préfère moins de mouvement |
| `camera.ajustement: "entier"` | l'image tient tout entière à l'écran ; le titre au-dessus, les répliques et la liste des actions dessous |
| `calque.ajustement: "couvrir"` | une image posée dans un cadre garde ses proportions |

Retiré : le mode « aperçu », qui lisait une visite auprès de l'application Marx Project.

Chaque scène a une lumière qui varie lentement et un souffle d'air (sur le bouton « Activer le son ») ; l'atelier et le vestiaire ont de la poussière dans la lumière. L'image est agrandie de 4 % pour que le regard suive le pointeur : ses bords dépassent un peu du cadre. Le portail d'aujourd'hui, l'atelier et le vestiaire ont un premier plan découpé à la main (les deux personnages, l'établi, le banc) qui glisse un peu plus que le fond quand le regard bouge. Les tracés sont dans `production/decoupes.json` ; `python3 outils/decouper.py visites/une-usine-deux-generations` (Python et Pillow) refait les fichiers.

## Vérifié le 2026-12-16

- Types, lint, 48 tests, build, contrôle de la visite en ligne de commande.
- Dans le navigateur intégré de l'application Claude, sur le dossier construit : le parcours portail → 1986 → atelier → pied à coulisse → vestiaire → photo → retour au présent ; le fondu vers 1986 ; une fiche ouverte au clavier, fermée par Échap, le focus rendu à son bouton ; l'écran de 360 px (image entière, boutons de 44 px, pas de défilement horizontal) ; aucune requête hors de la page ; aucune erreur en console.
- Quatre des cinq liens des fiches renvoient une page ; leur contenu n'a pas été lu. Celui du Science Museum Group refuse les requêtes automatiques.

## Non vérifié

- Le contenu des notices liées, et l'exactitude des fiches : personne ne les a relues.
- Les conditions d'usage des images générées : dans les crédits, usage commercial « à vérifier ».
- Un téléphone réel, le toucher, un lecteur d'écran, un navigateur ordinaire, la préférence de mouvement réduit dans un navigateur (elle n'est couverte que par un test).

## Pas fait

- Le schéma interactif du pied à coulisse (becs, agrandissement du vernier) : la fiche donne le texte et la caméra s'approche de l'outil.
- Une voix : la visite se joue en texte.
- Une mise en ligne de la visite elle-même.
