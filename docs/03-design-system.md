# Identité et design system

Le code fait foi : `src/design-system` contient les jetons, les composants, les icônes et la marque. Une planche illustrée accompagne le projet.

## Direction : Tounsi Premium

**La Tunisie par ses lieux et sa lumière.** Pas de dôme en filigrane, pas de jasmin, pas de drapeau. L'identité tient à quatre choses, et chacune sert à quelque chose dans l'application.

- **L'image d'un lieu.** Chaque lieu a la sienne, dessinée en 3D pour HKEYA avec la même lumière rasante, les mêmes matières et la même palette. Elle dit où l'on va avant tout texte.
- **Le nom calligraphié.** Posé dans le ciel de l'image, en arabe dans toutes les langues, comme une enseigne. Seulement sur une grande image : un bandeau n'a pas assez de ciel.
- **La porte.** Le H du logo est une porte, un soleil terracotta dans l'ouverture.
- **L'étoile et la croix.** Le motif des carreaux tunisiens, réduit à un trait. Il reste derrière la marque ou au bout d'une carte, jamais sous une phrase.

Tout le reste se tait : fonds clairs, grands blancs, une seule forme de bouton, aucun filet décoratif.

## Marque

- **Logo principal.** HKEYA, lettres dessinées pour la marque. Le H, l'Y et le A partagent la même arche.
- **Symbole.** Le H seul, pour l'icône et les petites tailles. Il se lit à 16 points.
- **Fichiers.** `assets/brand` : logo et symbole en version foncée, claire et monochrome, motif, icône iOS, couches Android, écran de démarrage. `npm run assets` les refabrique depuis les tracés de `src/design-system/brand/paths.ts`.

Garder autour du logo un espace égal à la largeur du H. Ne pas l'incliner, ne pas l'ombrer. Sur un fond foncé, les lettres passent au blanc cassé et le soleil reste terracotta.

## Couleurs

| Nom                | Valeur    | Emploi                                              |
| ------------------ | --------- | --------------------------------------------------- |
| Bleu Sidi Bou Saïd | `#287FA5` | Identité : gouvernorats visités, liens, carte bleue |
| Bleu profond       | `#173D52` | Navigation, titres, commande principale, repères    |
| Blanc cassé        | `#F8F5EF` | Fond principal                                      |
| Sable tunisien     | `#E8D9C3` | Terre sur la carte, commande secondaire             |
| Terracotta         | `#C76D4B` | Accent : lieu choisi, nouveauté, soleil du logo     |
| Vert olive         | `#75836A` | Confirmations                                       |
| Noir charbon       | `#252525` | Texte principal                                     |

Les autres teintes sont des dérivés, assombris pour le texte ou éclaircis pour la nuit. Le blanc sur la terracotta officielle donne 3,7 pour 1 : assez pour une icône, trop peu pour un texte. Un texte emploie donc `#B35B3B`.

`palette.ts` est le seul fichier où une couleur s'écrit, le linter refuse les autres. Un composant demande un rôle (`textSoft`, `warm`, `control`), jamais une couleur. Deux thèmes, clair et nuit. Les tests mesurent 29 couples de texte à 4,5 pour 1 et 10 couples graphiques à 3 pour 1 dans chacun.

## Typographie

**Zain** pour l'interface : latin et arabe dessinés ensemble, donc de même gris, en trois graisses. **Aref Ruqaa** pour les noms de lieux calligraphiés, et rien d'autre.

Douze styles, de `hero` (56) à `tab` (13). L'arabe reçoit 12 % d'interligne en plus pour ses voyelles et ses points. Le réglage « Taille du texte » s'ajoute à celui du téléphone, jusqu'à 1,3. Un téléphone coupe un texte au bord de sa ligne, donc l'accent d'un « À » ou la jambe d'un « ج ». `Text` les laisse sortir : par un cadre calculé dans `lines.ts` sur iPhone, par un réglage de débordement sur Android.

## Formes, espaces, mouvement

- Rythme de 4 points : 2, 4, 8, 12, 16, 20, 24, 32, 48.
- Rayons : 14 pour un champ, 22 pour une image ou une carte, 28 pour une feuille, pastille pour une commande.
- Une seule ombre, très légère, sous ce qui flotte : barre de navigation, fiche de la carte, message.
- Cible tactile : 48 points pour une commande, 44 pour un filtre.
- Durées : 100, 150, 200 ou 300 ms. Entrée en décélération, sortie en accélération, sans rebond. Le réglage « réduire les animations » du téléphone est respecté.
- Retour tactile : léger pour choisir et ouvrir, succès pour une sortie créée ou une visite ajoutée.

## Icônes

Cinquante icônes dessinées pour HKEYA. Un trait de 1,8 sur une grille de 24, extrémités rondes. L'onglet actif reçoit un détail terracotta. Une icône qui porte une direction se retourne en arabe.

## Composants

| Composant                                         | Rôle                              | Variantes et états                                                                    |
| ------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------- |
| `Button`                                          | Une action, un verbe              | Principal, secondaire, discret, sur image, danger ; compact, large, en cours, inactif |
| `IconButton`                                      | Action répétée                    | Avec point de nouveauté ; nom lu obligatoire                                          |
| `Chip`                                            | Filtre ou raccourci               | Case, choix unique ou simple action ; sélectionné                                     |
| `TextField`, `SearchField`, `SelectField`         | Saisie et choix                   | Étiquette toujours visible, aide, erreur, compteur                                    |
| `DayPicker`, `Stepper`                            | Jour, heure, durée                | Aujourd'hui, choisi, passé ; bornes                                                   |
| `Row`, `Rows`, `SwitchRow`, `Options`, `Section`  | Réglages, menus, choix            | Chevron si la ligne mène ailleurs                                                     |
| `Sheet`, `Confirm`                                | Feuille du bas, confirmation      | Ferme par le fond, la croix, Échap ou le retour                                       |
| `ToastHost`, `Banner`                             | Message bref, information de page | Annoncés aux lecteurs d'écran                                                         |
| `EmptyState`, `ErrorState`, `Skeleton`, `Spinner` | Vide, panne, attente              | Toujours un geste pour en sortir                                                      |
| `Sign`                                            | Nom calligraphié                  | Se réduit pour tenir dans la place donnée                                             |
| `Motif`, `BrandPanel`                             | Motif et marque                   | Fondu du côté du texte                                                                |
| `PlaceCard`, `PlaceTile`, `PlaceRow`              | Un lieu                           | Grande carte, vignette, ligne                                                         |
| `OutingCard`, `Timeline`                          | Une sortie                        | À venir, passée ; route, lieu, pause, retour                                          |
| `Passport`                                        | Carte des gouvernorats visités    | Vide, en cours, complète                                                              |

## Rédaction

- On tutoie. Phrases courtes, présent, verbes concrets.
- Un bouton dit ce qui va se passer : « Créer la sortie », jamais « OK ».
- Une erreur dit la cause, puis le geste : « Pas de connexion. Vérifie ton réseau, puis réessaie. »
- Une estimation se dit comme telle : « environ 55 km ».
- Le derja est écrit comme il se parle.

## Les images des lieux

Rendues avec Blender à partir de scènes écrites pour HKEYA, 960 × 1200, ciel en haut et sujet en bas pour laisser la place au nom. `tools/images/build.py` les prépare en deux tailles WebP et mesure pour chacune la couleur du ciel, l'encre la plus lisible et la largeur du nom. L'ensemble pèse 2,3 Mo.

Ce sont des dessins, et la page d'un lieu le dit : « Image dessinée pour HKEYA », avec un lien vers de vraies photos.

## Ajouter un composant

1. Chercher d'abord dans la liste. Trois usages au moins avant d'en créer un.
2. Styles par `makeStyles`, couleurs par rôle, espaces par `space`.
3. `start` et `end`, jamais gauche et droite.
4. Nom lu, rôle et état exposés avec les attributs `aria-*`.
5. Lancer `npm run test:web` : chaque écran passe en trois langues, de 320 à 820 points, avec le texte très grand et l'audit d'accessibilité.
