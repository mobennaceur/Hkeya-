# Construire et publier

## L'application web, déjà en ligne

https://mobennaceur.github.io/Hkeya-/ s'ouvre dans Safari ou Chrome et se pose sur l'écran d'accueil. `.github/workflows/web.yml` la fabrique, l'essaie et la met en ligne à chaque envoi sur `main`. Le dépôt est réglé pour cela : Settings, Pages, Source « GitHub Actions ».

Sur un autre hébergement, la variable `HKEYA_BASE_URL` donne le sous-dossier :

```bash
HKEYA_BASE_URL=/sorties npm run export:pages
```

Le dossier `dist-pages` se pose tel quel. Le site doit être en HTTPS : sans lui, un navigateur refuse l'installation et la position.

## Les applications natives

L'identifiant `app.hkeya.mobile` dans `app.json` est provisoire. Il devient définitif à la première publication : le choisir avec le nom de domaine.

**Sur un appareil branché :**

```bash
npx expo run:ios --device --configuration Release   # Mac avec Xcode
npx expo run:android --variant release              # Android Studio
```

**Sans Mac ni Android Studio**, avec un compte Expo gratuit :

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli build --profile preview --platform all
```

`eas.json` contient deux profils. `preview` sert à partager une version d'essai. `production` prépare l'envoi aux magasins et exige un serveur : sans les deux variables Supabase, la construction s'arrête avec un message, pour qu'une démonstration ne parte pas par oubli.

## Ce que GitHub refait à chaque envoi

- **Vérifier** : types, règles, tests, base de données, tous les écrans dans Chrome, le moteur de Safari, l'application branchée sur un serveur local.
- **Application web** : fabrique, essaie et met en ligne.
- **Application iPhone** et **Application Android** : compilent l'application native, puis jouent deux parcours sur un téléphone simulé. Découvrir : langue, départ, envies, carte, recherche, lieu, carnet, passage à l'arabe. Organiser : une idée, la sortie, une pause, une note, fermeture, réouverture.
- **Installation depuis Safari** : pose la version web sur l'écran d'accueil d'un iPhone simulé en suivant les gestes affichés, puis s'en sert avec et sans réseau.

Les captures sont dans les branches `captures-iphone`, `captures-android` et `captures-installation`.

## Premier essai sur un vrai téléphone

À vérifier, dans cet ordre :

1. L'icône, l'ouverture sans éclair blanc, puis l'accueil.
2. Une sortie créée, réglée, l'application fermée aussitôt, puis rouverte : tout y est.
3. « Utiliser ma position » : les temps de route changent.
4. « Calendrier » ouvre une fiche remplie, avec deux rappels.
5. « Y aller » ouvre l'application de cartes choisie au bon endroit.
6. En mode avion : accueil, carte, page d'un lieu et sorties s'ouvrent.
7. Le passage à l'arabe retourne toute l'interface, sauf la carte.
8. VoiceOver ou TalkBack lit un lieu en une phrase, puis ses boutons.
9. La carte se déplace et s'agrandit sans saccade.

## Magasins

|                    | App Store                           | Google Play                             |
| ------------------ | ----------------------------------- | --------------------------------------- |
| Compte développeur | 99 $ par an                         | 25 $ une fois                           |
| Envoi              | `npx eas-cli submit --platform ios` | `npx eas-cli submit --platform android` |

Tarifs relevés le 24 décembre 2026 sur les sites d'[Apple](https://developer.apple.com/programs/enroll/) et de [Google](https://support.google.com/googleplay/android-developer/answer/6112435).

Les deux magasins demandent :

- une politique de confidentialité en ligne et une adresse de contact, **à créer** ;
- la suppression du compte dans l'application, **faite**, dans Réglages ;
- la déclaration des données : adresse e-mail, prénom, sorties, carnet, propositions. La position n'est pas collectée. Aucune publicité, aucun traceur ;
- un compte de démonstration pour l'examinateur.

## Avant l'ouverture au public

1. Faire relire l'arabe et le derja par une personne dont c'est la langue.
2. Faire relire les 31 pages par quelqu'un qui connaît les lieux, puis en ajouter.
3. Vérifier le nom auprès de l'INNORPI.
4. Brancher le serveur ([04-supabase.md](04-supabase.md)) et désigner qui répond aux propositions.
5. Choisir un nom de domaine, puis changer l'adresse des liens partagés dans `src/lib/links.ts`.
