# HKEYA

**Où on va ?** HKEYA donne des idées de sorties partout en Tunisie, organise la journée et garde la trace des lieux vus. En français, en arabe et en derja.

**L'application s'ouvre à cette adresse : https://mobennaceur.github.io/Hkeya-/**

![Accueil, page d'un lieu, journée organisée et carnet](docs/apercu.jpg)

- **Trouver.** 31 lieux dans les 24 gouvernorats, classés selon le point de départ, la saison et les envies. Une carte, une recherche, des filtres.
- **Organiser.** Un lieu, un déjeuner, un deuxième arrêt : HKEYA calcule la route, les heures d'arrivée, le retour et le coucher du soleil. Le programme part dans un message ou dans le calendrier.
- **Garder la trace.** Les lieux gardés, les lieux vus, et une carte de la Tunisie qui se colorie gouvernorat par gouvernorat.

Tout fonctionne sans compte et sans réseau.

## La poser sur l'écran d'accueil

- **iPhone.** Ouvrir l'adresse dans Safari et toucher « Installer HKEYA ». L'application montre les gestes à faire, avec les mots des menus du téléphone.
- **Android et ordinateur.** La même adresse dans Chrome ou Edge, puis « Installer ».

Une nouvelle version remplace l'ancienne toute seule, à l'ouverture suivante avec du réseau.

## À savoir avant de commencer

- Le brief renvoyait à une proposition de départ qui n'était pas jointe. La fonction de l'application est donc une hypothèse : [docs/01-concept.md](docs/01-concept.md) l'explique.
- Sans serveur, l'application tourne en **démonstration** : les lieux sont réels, et ce que la personne crée reste sur son appareil. L'écran Réglages, rubrique Données, le dit.
- Ce qui est vérifié, et ce qui ne l'est pas encore, figure dans [docs/06-etat.md](docs/06-etat.md).

## Lancer le projet

Il faut Node 22.18, 24.3 ou 26, ou plus récent dans ces versions.

```bash
npm install
npx expo start
```

Puis `i` pour le simulateur iPhone (Mac avec Xcode), `a` pour l'émulateur Android (Android Studio), `w` pour un navigateur.

L'application native complète, avec son icône et son écran de démarrage :

```bash
npx expo run:ios       # Mac avec Xcode
npx expo run:android   # Android Studio et un appareil ou un émulateur
```

Les dossiers `ios/` et `android/` sont générés par Expo : le natif se règle dans `app.json`.

## Brancher un serveur

```bash
cp .env.example .env
```

| Variable                               | Rôle                                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_DATA_SOURCE`              | `demo` ou `supabase`. Vide, l'application choisit d'après les deux variables suivantes. |
| `EXPO_PUBLIC_SUPABASE_URL`             | Adresse du projet Supabase.                                                             |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clé publique. Elle peut figurer dans l'application : la base tient les droits.          |

[docs/04-supabase.md](docs/04-supabase.md) donne la marche à suivre. Une clé secrète placée dans une variable `EXPO_PUBLIC_…` arrête la construction.

Pour essayer le mode serveur sans créer de projet, `node tools/backend/serve.mjs 54321` lance un backend compatible en local et affiche l'adresse et la clé à recopier.

## Vérifier

| Commande                                     | Ce qu'elle vérifie                                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run check`                              | Types, règles de code, format, tests iOS et Android, attaques et contrat de la base             |
| `npm run export:web && npm run test:web`     | Tous les écrans en trois langues, audit d'accessibilité, parcours complets dans Chrome          |
| `npm run test:webkit`                        | Les mêmes gestes dans le moteur de Safari (Linux, WebKitGTK)                                    |
| `npm run test:server`                        | L'application branchée sur un Supabase local : un carnet suit sa propriétaire, personne d'autre |
| `npm run export:pages && npm run test:pages` | La version installable : installation, ouverture sans réseau, mise à jour                       |

Les essais dans un navigateur demandent Google Chrome. S'il n'est pas à l'endroit habituel, donner son chemin dans la variable `CHROME`.

## Fabriquer

| Commande               | Ce qu'elle produit                                                       |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run assets`       | Icônes, écran de démarrage, logos et motif, depuis les tracés du code    |
| `npm run export:web`   | La version web, dans `dist`                                              |
| `npm run export:pages` | La version installable, dans `dist-pages`                                |
| `npm run launch`       | Captures pour les magasins et visuels de lancement, dans `assets/launch` |

À chaque envoi sur `main`, GitHub rejoue les contrôles, met l'application en ligne, compile les versions iPhone et Android et les essaie sur des téléphones simulés.

## Documentation

1. [Concept, public et parcours](docs/01-concept.md)
2. [Architecture](docs/02-architecture.md)
3. [Identité et design system](docs/03-design-system.md)
4. [Installer Supabase](docs/04-supabase.md)
5. [Construire et publier](docs/05-publier.md)
6. [État, essais et limites](docs/06-etat.md)
7. [Kit de lancement](docs/07-lancement.md)
8. [Fonctionnalités, une par une](docs/08-fonctionnalites.md)
9. [Exigences du brief et réponses](docs/09-exigences.md)
10. [Les lieux et leurs sources](docs/10-lieux.md)

## Licences

Le code et les images appartiennent à leur propriétaire et ne sont pas publiés sous licence libre. Polices Zain et Aref Ruqaa : SIL Open Font License 1.1, textes dans `assets/fonts`. Contours des gouvernorats : geoBoundaries, d'après OpenStreetMap (ODbL). Pays voisins : Natural Earth, domaine public. Temps de route : OSRM, sur les données OpenStreetMap (ODbL).
