# Construire et publier

## Avant de commencer

L'identifiant `app.hkeya.mobile` dans `app.json` est provisoire. Il devient définitif à la première publication : choisis-le avec le nom de domaine.

## Sans magasin, dès maintenant

**L'application web** s'ouvre à l'adresse https://mobennaceur.github.io/Hkeya-/ et se pose sur l'écran d'accueil. `.github/workflows/web.yml` la met en ligne à chaque envoi sur `main`. Une seule chose est à faire à la main, une fois : dans le dépôt, Settings, Pages, choisir « GitHub Actions » sous Source. La mise en ligne attend ce choix et part toute seule.

Sur un autre hébergement, la variable `HKEYA_BASE_URL` donne le sous-dossier (`/Hkeya-` par défaut) :

```bash
HKEYA_BASE_URL=/ecouter npm run export:pages
```

Le dossier `dist-pages` se pose alors tel quel. Le site doit être en HTTPS : sans lui, un navigateur refuse le micro et l'installation.

**L'APK Android** est posé par `.github/workflows/android.yml` dans les Releases du dépôt, toujours à la même adresse. Il est signé avec une clé d'essai : une nouvelle version s'installe par-dessus l'ancienne, mais Google Play le refuse.

## Premier essai sur téléphone

C'est l'étape la plus importante : aucun appareil n'était disponible pendant le développement.

**Android**, avec l'APK ci-dessus, ou depuis Android Studio avec un téléphone branché en mode développeur :

```bash
npx expo run:android --variant release
```

**iPhone**, avec la version installable, ou en version native depuis un Mac avec Xcode :

```bash
npx expo run:ios --device --configuration Release
```

À vérifier, dans cet ordre :

1. L'écran de démarrage bleu, puis les carreaux. Rien ne doit clignoter en blanc.
2. Une histoire s'écoute, continue écran verrouillé, et se commande depuis l'écran verrouillé.
3. Un appel entrant pendant un enregistrement met la prise en pause sans la perdre. Au retour, rien ne s'enregistre tant qu'on n'a pas appuyé sur « Reprendre ».
4. Un enregistrement de dix minutes se publie. Relever la taille du fichier : 4,8 Mo attendus.
5. Le passage en arabe retourne toute l'interface, y compris sur un téléphone réglé en arabe.
6. VoiceOver et TalkBack lisent les histoires dans la bonne langue.
7. Le bouton silencieux de l'iPhone n'empêche pas l'écoute.
8. Sur iPhone, un message apparaît bien par-dessus le lecteur et par-dessus une feuille ouverte.
9. Une musique arrêtée par HKEYA ne repart pas à la première pause.

## Construire sans Mac ni Android Studio

**GitHub Actions.** À chaque envoi sur `main` :

- « Vérifier » : types, règles, tests, backend, navigateurs ;
- « Application web » : fabrique, essaie et met en ligne la version que l'on ouvre dans Safari ;
- « Application Android » : fabrique l'APK, l'ouvre sur un émulateur, écoute une histoire, en raconte une ;
- « Application iPhone » : compile l'application native et joue les mêmes parcours sur un iPhone simulé ;
- « Installation depuis Safari » : pose la version installable sur l'écran d'accueil d'un iPhone simulé en suivant les gestes affichés, puis s'en sert avec et sans réseau.

« Ménage quotidien » ne tourne qu'avec un serveur : voir [04-supabase.md](04-supabase.md).

L'application construite est en démonstration tant que les variables `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ne sont pas remplies dans Settings, Secrets and variables, Actions, onglet Variables.

**Expo (EAS).** Avec un compte Expo gratuit :

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli build --profile preview --platform android
```

`eas.json` contient deux profils : `preview` (APK à partager, en démonstration sauf indication contraire) et `production` (magasins).

Le profil `production` exige un serveur. Déclare les deux variables ci-dessus dans l'environnement « production » du projet, sur expo.dev. Sans elles, la construction s'arrête avec un message : une application envoyée aux magasins ne peut pas partir en démonstration par oubli.

## Magasins

|                    | App Store                           | Google Play                             |
| ------------------ | ----------------------------------- | --------------------------------------- |
| Compte développeur | 99 $ par an                         | 25 $ une fois                           |
| Envoi              | `npx eas-cli submit --platform ios` | `npx eas-cli submit --platform android` |

Tarifs relevés le 24 décembre 2026 sur les sites d’[Apple](https://developer.apple.com/programs/enroll/) et de [Google](https://support.google.com/googleplay/android-developer/answer/6112435).

Les deux magasins demandent pour une application où l'on publie :

- des conditions d'utilisation et une politique de confidentialité en ligne, à rédiger avec un juriste. La voix est une donnée personnelle ;
- un moyen de signaler et de bloquer : **fait**, dans le menu d'une histoire et d'une personne ;
- la suppression du compte dans l'application : **fait**, dans Paramètres ;
- une adresse de contact pour la modération : **à créer** ;
- la déclaration des données collectées : adresse e-mail, nom affiché, enregistrements audio, historique d'écoute. Aucune publicité, aucun traceur ;
- un compte de démonstration pour l'examinateur.

## Avant l'ouverture au public

1. Remplacer les douze histoires d'exemple par de vraies voix.
2. Faire relire l'arabe et le derja par une personne dont c'est la langue.
3. Vérifier le nom auprès de l'INNORPI.
4. Désigner qui modère, et à quelle heure.
5. Créer le site qui recevra les liens partagés, puis renseigner `EXPO_PUBLIC_SHARE_BASE_URL`.
