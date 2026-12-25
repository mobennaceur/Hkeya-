# Identité et design system

Le catalogue vivant se trouve dans l'application : Paramètres, À propos, Catalogue des composants. Il montre le code réel, dans la langue, le thème et la taille de texte choisis.

## Direction

**La Tunisie par ses objets, sans carte postale.** Pas de jasmin en filigrane, pas de dôme en fond d'écran, pas de drapeau. L'identité vient de trois objets du quotidien qui servent à quelque chose dans l'application : le carreau, la porte, la plaque de rue.

L'audace est placée à un seul endroit, les carreaux. Tout le reste se tait : fonds clairs, filets fins, une seule forme de bouton.

## Marque

- **Symbole.** Une porte qui parle : l'arc outrepassé, la queue d'une bulle, une lumière chaude dans l'ouverture. Il se lit à 16 points.
- **Lettrage HKEYA.** Dessiné pour la marque. Le H, le Y et le A partagent la même arche.
- **Lettrage حكاية.** Coufique, d'après Reem Kufi Bold. L'interface arabe l'emploie à la place du lettrage latin.
- **Fichiers.** `assets/brand` contient l'icône, les couches Android, l'écran de démarrage et les logos SVG : principal, clair, arabe, bilingue, symbole, monochrome. `npm run assets` les régénère depuis les tracés du code.

Espace libre autour du symbole : la largeur de la porte. Pas d'ombre, pas de dégradé, pas de rotation. Sur le bleu, la bulle passe au blanc cassé et la porte reste terracotta.

## Couleurs

| Nom                | Valeur    | Emploi                                       |
| ------------------ | --------- | -------------------------------------------- |
| Bleu Sidi Bou Saïd | `#287FA5` | Identité, sélection, avancement, plaques     |
| Bleu profond       | `#173D52` | Navigation, commande principale, lecteur     |
| Blanc cassé        | `#F8F5EF` | Fond                                         |
| Sable              | `#E8D9C3` | Surfaces secondaires, carreaux nus           |
| Terracotta         | `#C76D4B` | La voix : porte « Raconter », enregistrement |
| Vert olive         | `#75836A` | Carreaux, confirmations                      |
| Noir charbon       | `#252525` | Texte                                        |

Les autres teintes sont des dérivés, assombris pour le texte ou éclaircis pour la nuit. Un exemple : le blanc sur la terracotta officielle donne 3,7 pour 1. C'est assez pour une icône, trop peu pour un texte. Les boutons terracotta emploient donc `#B35B3B`, à 4,7 pour 1.

`src/design-system/palette.ts` est le seul fichier où une couleur s'écrit. Le linter refuse les autres, en hexadécimal, en `rgb()` ou par leur nom. Un composant demande un rôle (`textSoft`, `warm`, `control`), jamais une couleur.

Le contour d'une commande (champ, case, pastille) emploie `control`, à 3 pour 1 au moins sur son fond. Un simple filet entre deux blocs emploie `line`, plus discret.

Trois thèmes : clair (par défaut), nuit, lecteur. Les tests mesurent vingt-et-un couples de texte et huit couples graphiques dans chacun.

## Typographie

**Reem Kufi** pour les titres : un coufique moderne, dont le latin a la même ossature. **Readex Pro** pour tout le reste : latin et arabe dessinés ensemble, donc de même gris.

Les deux polices sont réduites à l'utile et complétées avec « ڨ » et « پ », qui manquaient. L'arabe reçoit 16 % d'interligne en plus pour loger voyelles et points. Onze styles, de `hero` (36) à `tab` (11,5), plus `caption` pour les deux chiffres posés dans une icône. Le réglage « Taille du texte » s'ajoute à celui du téléphone.

## Formes, espaces, mouvement

- Rythme de 4 points : 2, 4, 8, 12, 16, 20, 24, 32, 48.
- Le rayon dit ce qu'est un objet : 5 pour un carreau, 6 pour une plaque, 12 pour un champ, 26 pour une feuille, pastille pour une commande.
- Joint de 3 points entre deux carreaux, partout.
- Cible tactile : 48 points pour une commande. Un filtre ou un bouton compact descend à 44. Le curseur de lecture en fait 40 de haut sur toute la largeur.
- Durées : 100, 150, 200 ou 300 ms. Entrée en décélération, sortie en accélération, sans rebond. Seules la transformation et l'opacité s'animent. Une exception : le battement des formes en attente dure 900 ms, car il dit que le chargement continue.
- Le réglage « réduire les animations » du téléphone est respecté.
- Retour tactile : léger pour lire et garder, moyen pour la porte, succès pour un carreau posé.

## Carreaux

Neuf motifs, un par thème. Trois dessins et trois cuissons par motif, soit 81 carreaux. L'identifiant de l'histoire choisit le sien : le même sur tous les téléphones, sans image à télécharger.

| Thème        | Motif                                                    |
| ------------ | -------------------------------------------------------- |
| Contes       | Étoile à huit branches                                   |
| Souvenirs    | Rosace à huit pétales                                    |
| Le quartier  | Quatre portes ouvertes sur une place                     |
| Cuisine      | Quatre rameaux d’olivier                                 |
| La mer       | Écailles, du large vers le rivage                        |
| Loin du pays | Rose des vents                                           |
| Légendes     | Patte de lion des céramiques de Qallaline                |
| Pour rire    | Losanges du margoum                                      |
| Football     | Octogones et cabochons, comme un ballon sur le carrelage |

## Composants

| Composant                                  | Rôle                         | Variantes et états                                                                                   |
| ------------------------------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| `Button`                                   | Une action, un verbe         | `primary`, `secondary`, `warm`, `quiet`, `danger` ; compact, large, en cours, inactif                |
| `IconButton`                               | Action répétée               | Rempli, avec point de nouveauté ou chiffres au centre ; nom lu obligatoire                           |
| `Chip`                                     | Filtre ou choix court        | Bouton, case, choix unique ; sélectionné                                                             |
| `TextField`                                | Saisie                       | Étiquette toujours visible, aide, erreur, compteur, plusieurs lignes                                 |
| `SelectField`                              | Choix dans une longue liste  | Valeur visible, liste dans une feuille                                                               |
| `Options`                                  | Choix unique ou multiple     | Avec aide et image                                                                                   |
| `Row`, `SwitchRow`, `Section`              | Réglages et menus            | Chevron si la ligne mène ailleurs                                                                    |
| `Sheet`, `useSheetSteps`, `Confirm`        | Feuille du bas, confirmation | Une seule feuille à la fois, qui change de contenu ; ferme par le fond, la croix, Échap ou le retour |
| `ToastHost`                                | Message bref                 | Passe devant les feuilles et le lecteur ; annoncé aux lecteurs d'écran                               |
| `Banner`                                   | Information dans la page     | Avec icône et action                                                                                 |
| `EmptyState`, `ErrorState`, `ListSkeleton` | Vide, panne, attente         | Toujours un geste pour en sortir                                                                     |
| `Scrubber`                                 | Curseur de lecture           | De gauche à droite dans toutes les langues ; clavier                                                 |
| `Plate`                                    | Un lieu                      | Une ou deux langues                                                                                  |
| `Tile`, `PaintingTile`                     | Une histoire                 | Peint, en cours, nu                                                                                  |
| `Door`, `BlankDoor`                        | Une personne                 | 48 portes ; vierge pour un visiteur                                                                  |

## Rédaction

- On tutoie. Phrases courtes, présent, verbes concrets.
- Un bouton dit ce qui va se passer : « Garder pour moi », jamais « OK ».
- Une erreur dit la cause, puis le geste : « Pas de connexion. Vérifie ton réseau, puis réessaie. »
- Le genre de la personne n'est jamais supposé.
- Le derja est écrit comme il se parle, avec ses mots : « حيطي », « ابعثها ».

## Ajouter un composant

1. Chercher d'abord dans le catalogue. Trois usages au moins avant d'en créer un.
2. Styles par `makeStyles`, couleurs par rôle, espaces par `space`.
3. `start` et `end`, jamais gauche et droite.
4. Nom lu, rôle et état exposés avec les attributs `aria-*`, compris par iOS, Android et le navigateur.
5. Son annonce dit tout ce qu'il montre. Les morceaux s'assemblent avec `join`, qui met la virgule de la bonne écriture.
6. L'ajouter au catalogue, puis lancer `npm run test:web`.
