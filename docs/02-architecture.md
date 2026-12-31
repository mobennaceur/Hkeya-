# Architecture

## Vue d'ensemble

```mermaid
flowchart TB
  E["Écrans<br/>src/app"] --> F["Fonctionnalités<br/>src/features"]
  E --> D["Design system<br/>src/design-system"]
  F --> D
  F --> C["Catalogue des lieux<br/>src/content"]
  F --> P["Contrat de données<br/>src/services/ports.ts"]
  P --> A1["Adaptateur démonstration"]
  P --> A2["Adaptateur Supabase"]
  A1 --> L[("Cet appareil")]
  A2 -- "sans compte" --> L
  A2 -- "avec un compte" --> S[("Supabase<br/>comptes et base")]
```

Une règle tient l'ensemble : **un écran ne sait jamais d'où viennent les données**. Il parle à un contrat que deux adaptateurs remplissent. Le linter refuse qu'un écran ou une fonctionnalité importe Supabase.

Les textes et les images des lieux vivent dans l'application. Ils s'ouvrent sans réseau, et une page ne dépend jamais d'une réponse. La base n'en garde que l'identifiant, le gouvernorat et le nom : de quoi vérifier qu'une sortie parle d'un lieu qui existe.

## Dossiers

- `src/app` : les routes (Expo Router). Un fichier, un écran.
- `src/features` : une fonctionnalité par dossier. `places` classe, cherche et mesure les routes ; `map` dessine la carte ; `outings` calcule et enregistre une journée ; `notebook`, `suggestions`, `inbox`, `auth`, `preferences`, `settings`, `install` et `forms` portent le reste.
- `src/content` : les 31 lieux dans les trois langues, et le registre de leurs images.
- `src/design-system` : jetons, composants, icônes, marque.
- `src/services` : contrat de données, adaptateurs, cache.
- `src/i18n` : textes des trois langues, durées et dates.
- `src/lib` : vocabulaire métier et petites fonctions sans dépendance.
- `supabase` : migrations SQL et configuration.
- `tools` : fabrication des images, des polices, de la carte et de la version installable, serveur local, essais sur téléphones simulés.
- `tests` : unitaires, écrans, contrat du backend, navigateurs, téléphones simulés, installation depuis Safari.

## Navigation

Quatre onglets : Découvrir, Carte, Sorties, Carnet. Tout le reste s'ouvre par-dessus. Chaque écran a une adresse : `hkeya://place/zaghouan` et https://mobennaceur.github.io/Hkeya-/place/zaghouan mènent au même endroit.

## Le calcul d'une journée

`src/features/outings/plan.ts` est du calcul pur, sans écran ni réseau.

1. Partir du chef-lieu choisi à l'heure choisie.
2. Pour chaque étape, ajouter la route depuis la précédente, puis le temps sur place. Une pause se prend là où l'on est.
3. Ajouter le retour, comparer au coucher du soleil du dernier lieu.
4. Signaler une journée trop longue : retour après 22 h, ou plus de sept heures de route.

**Les temps de route** (`travel.ts`, `roads.ts`) viennent d'OSRM, calculés une fois pour toutes entre les 24 chefs-lieux et les 31 lieux, et entre lieux voisins. L'application y ajoute trois minutes pour sortir de la ville et se garer, puis arrondit à cinq minutes. Depuis la position du téléphone, elle estime la route jusqu'à la ville la plus proche. Tout marche sans réseau, et rien ne tient compte de la circulation du moment.

**Le coucher du soleil** (`sun.ts`) suit la formule de la NOAA, juste à une ou deux minutes près.

## État

- **Données personnelles** : TanStack Query. Une copie reste sept jours sur l'appareil pour ouvrir tout de suite. Elle ne fait pas foi : la source est relue derrière à chaque ouverture.
- **Réglages et brouillons** : Zustand, enregistrés sur l'appareil.
- **Filtres de la carte** : un petit magasin partagé entre la carte, la liste et l'accueil.
- **Heure** : `useClock`. Le compilateur React garde le résultat d'un calcul dont les entrées ne changent pas ; une heure lue directement resterait celle de l'ouverture.

### Quand un geste et une réponse se croisent

Une sortie se règle par petits gestes, et chacun part vers la source une demi-seconde après le dernier. Entre-temps, une ancienne réponse peut arriver. `src/features/outings/queries.ts` garde donc la dernière version que la source n'a pas confirmée et la pose par-dessus toute lecture. Quitter l'écran ou mettre l'application de côté envoie sans attendre. Sans réseau, cette version reste en main et repart à son retour, tant que l'application est ouverte.

Pour les autres listes, `services/optimistic.ts` montre le résultat tout de suite, arrête la lecture en cours et revient en arrière si la source refuse.

## Avec ou sans compte

Sans compte, tout s'écrit dans un espace de l'appareil. À l'ouverture d'un compte, `adopt()` verse cet espace dans le compte. L'espace ne se vide qu'une fois tout arrivé, et rejouer l'opération ne double rien.

À la déconnexion, la session quitte l'appareil tout de suite, même sans réseau. Les listes personnelles, la copie sur le disque et ce qui n'était pas encore envoyé s'effacent.

Entre deux téléphones du même compte, la version enregistrée en dernier l'emporte pour la sortie entière.

## Version installable

La même application s'installe depuis un navigateur. `npm run export:pages` construit la version web pour un sous-dossier, puis `tools/web/installable.mjs` ajoute un manifeste, des icônes et un service worker (`tools/web/sw.js`).

- À la première visite, l'application et ses polices sont gardées. Les images suivent, et ce qui manque est redemandé plus tard : un téléphone coupe volontiers un long téléchargement.
- « Prête » ne s'affiche dans les réglages que si l'ouverture en cours est venue du téléphone lui-même.
- Une nouvelle version se télécharge en silence et prend la place de l'ancienne quand on quitte l'application des yeux. Le nom d'un fichier porte l'empreinte de son contenu : ce qui n'a pas changé n'est pas téléchargé de nouveau.
- Une adresse ouverte directement, comme celle d'un lieu partagé, passe par la page 404 de GitHub Pages, qui contient l'application.
- Safari ne sait pas proposer l'installation : `src/features/install` montre les gestes, avec les mots des menus du téléphone.

## Langues et sens de lecture

Le français sert de référence : une clé oubliée en arabe ou en derja ne compile pas. Le sens de lecture vient du style `direction` de la racine, doublé de l'attribut `dir` dans un navigateur. On change donc de langue sans redémarrer. Les composants n'emploient que `start` et `end`, une règle du linter y veille.

La carte ne se retourne pas : l'est reste à droite dans toutes les langues.

Un nom écrit par quelqu'un est isolé (`own`) quand il entre dans une phrase, sans quoi un titre français renverrait la ponctuation arabe du mauvais côté.

Ajouter une langue demande un fichier dans `src/i18n/messages`, une entrée dans `locales.ts` et les textes des lieux.

## Sécurité

- Aucune clé secrète dans le code. `app.config.js` arrête la construction si une variable publique en contient une.
- Chaque table est fermée par défaut. Les privilèges limitent les colonnes, les politiques limitent les lignes, et personne ne lit la ligne d'un autre.
- Une sortie s'écrit par une seule fonction de la base, qui vérifie le propriétaire, les limites et les longueurs, et enregistre tout ou rien.
- L'état d'une proposition ne se choisit pas depuis l'application. Dix propositions par jour, comptées par la base sous verrou.
- Personne ne peut s'appeler HKEYA, même avec un caractère invisible au milieu.
- Le jeton de session est dans le trousseau iOS ou le Keystore Android.
- La position du téléphone sert au calcul des routes et reste sur l'appareil. L'adresse e-mail n'est jamais écrite dans la copie du disque.
- Autorisations demandées : la position, si la personne touche « Utiliser ma position ». Rien d'autre.
- **À faire avec un nom de domaine** : des liens vérifiés (Universal Links, App Links) pour les e-mails de confirmation. En attendant, PKCE empêche de se servir d'un lien intercepté.

## Décisions et écarts avec le brief

- **StyleSheet et jetons plutôt que NativeWind.** Le brief laisse le choix. La nuit, l'arabe et la taille du texte demandent des styles calculés, et cela évite une dépendance.
- **Carte dessinée par l'application.** Une carte en ligne demanderait une clé, un compte et du réseau. Celle-ci pèse 15 Ko et s'ouvre partout.
- **Pas de Supabase Storage.** Aucune image n'est envoyée par une personne : il n'y a rien à stocker ni à modérer.
- **Connexion par e-mail uniquement.** Google et Apple demandent des comptes développeur.
- **Pas de notification push.** L'envoi demande des certificats Apple et Google. Le calendrier du téléphone tient ce rôle.
- **`tinbase` comme serveur local.** Il exécute les migrations et les règles d'accès sur un vrai moteur Postgres, sans Docker. Il sert aux tests seulement.
