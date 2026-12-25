# HKEYA

Application iOS et Android pour écouter et raconter des histoires tunisiennes, de vive voix. Interface en français, en arabe et en derja.

Chaque histoire a son carreau de céramique, qui se peint pendant l'écoute et se pose sur « Mon mur » à la fin. Chaque personne a sa porte cloutée. Chaque lieu a sa plaque de rue.

![Accueil, lecteur, enregistreur et recherche, photographiés sur un Android simulé](docs/apercu.jpg)

## L'installer sur un téléphone

- **iPhone, sans App Store.** Ouvre https://mobennaceur.github.io/Hkeya-/ dans Safari et touche « Installer HKEYA ». L'application montre les gestes à faire, avec les mots de ton téléphone. Elle s'ouvre ensuite depuis son icône, et ses douze histoires s'écoutent sans réseau : Paramètres, « Écoute sans réseau », dit quand c'est prêt.
- **Android.** Ouvre [HKEYA.apk](https://github.com/mobennaceur/Hkeya-/releases/download/android/HKEYA.apk) depuis le téléphone et accepte l'installation. C'est l'application native, signée avec une clé d'essai. L'adresse ci-dessus marche aussi, dans Chrome.
- **Ordinateur.** La même adresse, dans Chrome ou Edge.

L'adresse web répond une fois la publication autorisée dans le dépôt, une seule fois : Settings, Pages, puis « GitHub Actions » sous Source. Il reste à relancer « Version installable » dans l'onglet Actions, avec « Run workflow ».

**À savoir avant de commencer**

- La fonction du produit est une hypothèse. Le brief renvoyait à une proposition initiale qui n'était pas jointe : [docs/01-concept.md](docs/01-concept.md) explique le choix et le repli possible.
- L'application n'a encore jamais tourné sur un vrai téléphone. Elle est vérifiée par des tests, dans Chrome et dans le moteur de Safari. Des essais sur téléphones simulés se rejouent à chaque envoi. [docs/06-etat.md](docs/06-etat.md) sépare ce qui est prouvé de ce qui ne l'est pas.

## Lancer le projet

Il faut Node 22.18, 24.3 ou 26, ou plus récent dans ces versions.

```bash
npm install
npx expo start
```

Puis, au choix :

- `i` ouvre le simulateur iPhone (Mac avec Xcode) ;
- `a` ouvre l'émulateur Android (Android Studio) ;
- `w` ouvre un navigateur ;
- le QR code ouvre l'application dans Expo Go, si la version publiée sur ton téléphone prend en charge le SDK 58.

Pour une vraie application installée, avec écran de démarrage, icône et lecture en arrière-plan :

```bash
npx expo run:android   # Android Studio et un appareil ou un émulateur
npx expo run:ios       # Mac avec Xcode
```

Les dossiers `ios/` et `android/` sont générés par Expo. On ne les modifie pas à la main : tout passe par `app.json`.

## Données : démonstration ou serveur

Sans configuration, l'application démarre en **démonstration**. Douze histoires d'exemple, lues par une voix de synthèse, sont livrées avec elle. Les comptes, les enregistrements et le mur sont réels mais restent sur l'appareil. Rien n'est envoyé. L'écran Paramètres, rubrique Données, l'affiche.

Pour brancher un projet Supabase :

```bash
cp .env.example .env
```

Renseigne `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, puis suis [docs/04-supabase.md](docs/04-supabase.md). La clé publique peut figurer dans l'application : les droits sont tenus par la base. La clé secrète ne doit jamais s'y trouver, et `app.config.js` arrête la construction si elle y est.

Pour essayer le mode serveur sans créer de projet, un backend compatible tourne en local, sans Docker :

```bash
node tools/backend/serve.mjs 54321
```

Il affiche l'adresse et la clé à recopier dans `.env`.

## Vérifier

| Commande                                     | Ce qu'elle vérifie                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`                          | Types stricts                                                                                                                    |
| `npm run lint`                               | Règles de code, dont l'interdiction des couleurs en dur et des positions gauche et droite                                        |
| `npm test`                                   | Tests unitaires et parcours d'écrans, avec les modules iOS puis Android                                                          |
| `npm run test:backend`                       | Attaques contre les règles d'accès, puis contrat complet de l'adaptateur Supabase                                                |
| `npm run export:web && npm run test:web`     | Tous les écrans en trois langues, audit d'accessibilité, écoute et enregistrement réels dans Chrome                              |
| `npm run test:webkit`                        | Écoute, enchaînement, lecture de droite à gauche et version installable sans réseau, dans le moteur de Safari (Linux, WebKitGTK) |
| `npm run test:server`                        | Une histoire entre deux personnes, application branchée sur le Supabase local                                                    |
| `npm run export:pages && npm run test:pages` | La version installable : installation, écoute sans réseau, mise à jour                                                           |
| `npm run check`                              | Les quatre premières lignes d'un coup, avec le format                                                                            |

Les essais dans le navigateur demandent Google Chrome. S'il n'est pas à l'endroit habituel, indique son chemin dans la variable `CHROME`.

## Fabriquer

| Commande               | Ce qu'elle produit                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run assets`       | Icônes, écran de démarrage et logos, depuis les tracés du code                                 |
| `npm run export:web`   | La version web, dans `dist`                                                                    |
| `npm run export:pages` | La version installable depuis un navigateur, dans `dist-pages`                                 |
| `npm run export:demo`  | La même, posable dans n'importe quel sous-dossier et cadrée comme un téléphone sur grand écran |
| `npm run launch`       | Captures pour les magasins et visuels de lancement, dans `assets/launch`                       |

À chaque envoi sur `main`, GitHub refait tout cela : l'APK, la version installable, l'application sur un iPhone simulé et sur un Android simulé. Les captures des simulateurs sont dans les branches `captures-iphone`, `captures-android` et `captures-installation`.

## Documentation

1. [Concept et hypothèses](docs/01-concept.md)
2. [Architecture](docs/02-architecture.md)
3. [Identité et design system](docs/03-design-system.md)
4. [Installer Supabase](docs/04-supabase.md)
5. [Construire et publier sur iOS et Android](docs/05-publier.md)
6. [Ce qui est fait, testé, et ce qui reste](docs/06-etat.md)
7. [Kit de lancement](docs/07-lancement.md)
8. [Revue du code, de la base et des textes](docs/08-revue.md)

## Licences

Le code appartient à son propriétaire et n'est pas publié sous licence libre. Polices Reem Kufi et Readex Pro : SIL Open Font License 1.1, textes dans `assets/fonts`. Voix d'exemple : Supertonic 3, licence OpenRAIL-M.
