# Architecture

## Vue d'ensemble

```mermaid
flowchart TB
  E["Écrans<br/>src/app"] --> F["Fonctionnalités<br/>src/features"]
  E --> D["Design system<br/>src/design-system"]
  F --> D
  F --> P["Contrat de données<br/>src/services/ports.ts"]
  P --> A1["Adaptateur démonstration<br/>cet appareil"]
  P --> A2["Adaptateur Supabase<br/>serveur"]
  A1 --> V["Coffre des enregistrements"]
  A2 --> V
  A2 --> S[("Supabase<br/>comptes, base, fichiers")]
```

Une règle tient l'ensemble : **un écran ne sait jamais d'où viennent les données**. Il parle à un contrat (`ports.ts`) que deux adaptateurs remplissent. Le linter refuse qu'un écran importe Supabase ou un adaptateur.

## Dossiers

- `src/app` : les routes (Expo Router). Un fichier, un écran. Presque pas de logique.
- `src/features` : une fonctionnalité par dossier (`auth`, `stories`, `player`, `record`, `library`, `people`, `inbox`, `safety`, `preferences`, `settings`, `install`). Chacune porte ses requêtes, son état et ses composants.
- `src/design-system` : jetons, composants, carreaux, portes, icônes, marque.
- `src/services` : contrat de données, adaptateurs, cache, moteur audio, coffre des enregistrements.
- `src/i18n` : textes des trois langues, durées et dates.
- `src/lib` : vocabulaire métier et petites fonctions sans dépendance.
- `supabase` : migrations SQL et configuration.
- `tools` : fabrication des images, des polices, des voix d'exemple et de la version installable, serveur local, essais sur téléphones simulés.
- `tests` : unitaires, écrans, contrat du backend, navigateur, téléphones simulés, installation depuis Safari.

## Navigation

Quatre onglets (Accueil, Explorer, Mon mur, Profil) et une porte centrale qui ouvre l'enregistreur en plein écran. Le lecteur se déplie depuis une barre au-dessus des onglets. Tous les écrans ont une adresse : `hkeya://story/<id>`, `hkeya://explore?theme=bhar`. Un lien s'ouvre même avant la présentation.

## État

- **Données du serveur** : TanStack Query, avec un cache gardé sept jours sur l'appareil. L'adresse e-mail, les notifications et les personnes bloquées ne quittent pas la mémoire.
- **Réglages, brouillons, mur du visiteur** : Zustand, enregistré sur l'appareil. Un brouillon appartient au compte qui l'a enregistré.
- **Lecteur** : un magasin Zustand devant un moteur audio unique. Ce que le moteur dit de l'histoire précédente n'est jamais porté au compte de la nouvelle.
- **Filtres** : dans l'adresse de l'écran. Un lien `hkeya://explore?theme=bhar` ouvre directement la bonne liste.
- **Refus** : une écriture que le serveur refuse s'explique d'un seul endroit (`src/features/refusals.ts`), même si l'écran qui l'a demandée s'est refermé entre-temps.
- **Heure** : `useClock`. Le compilateur React, activé dans `app.json`, garde le résultat de tout calcul dont les entrées ne changent pas. Une heure lue directement resterait celle de l'ouverture. Jest emploie le même compilateur, pour tester le code livré.

## Sans réseau

- Les listes, les fiches et le mur se montrent depuis la dernière copie reçue, avec un bandeau qui le dit.
- Les écoutes d'un compte sont écrites sur l'appareil avant d'être envoyées (`hkeya.unsent`), puis renvoyées au retour du réseau. Entre deux appareils, la position la plus récente gagne et un carreau posé le reste.
- « Garder », « Merci » et « Suivre » réagissent tout de suite, et reviennent en arrière si le serveur refuse.
- Un envoi interrompu se reprend : le même brouillon donne la même histoire, jamais deux.
- Une session dont le jeton a expiré reste ouverte : la personne gardée sur l'appareil suffit pour afficher ses copies, le serveur vérifie le jeton à chaque demande.

## Se déconnecter

La session quitte l'appareil tout de suite, même sans réseau. Le serveur en est prévenu derrière, dès qu'il répond : une coupure ne retient personne connecté sur un téléphone prêté.

Le lecteur s'arrête, les listes personnelles et les écoutes en attente s'effacent, les listes publiques repartent de zéro (elles pouvaient contenir une histoire privée) et la copie sur le disque est supprimée. Les brouillons du compte restent sur l'appareil, invisibles pour les autres. Supprimer le compte les efface.

Une réponse demandée par une personne peut arriver après qu'une autre a pris le téléphone. `sameAccount` compare les deux comptes avant d'écrire quoi que ce soit dans les listes. Pour les écoutes, la base fait la même vérification : `save_progress` reçoit le compte visé et refuse une session qui n'est pas la sienne.

## Audio

Lecture et enregistrement passent par `expo-audio` sur téléphone. Le moteur est isolé derrière une interface de huit méthodes (`src/services/audio/types.ts`), ce qui permet de tester le lecteur sans haut-parleur. Le navigateur a le sien : Safari n'accorde le son qu'à un élément lancé pendant un geste, il faut donc garder le même d'une histoire à l'autre.

L'enregistrement est en mono, AAC, 64 kbit/s. L'écran reste allumé. Un appel, ou une autre application, met en pause sans rien perdre. Une prise terminée devient aussitôt un brouillon.

## Version installable

La même application s'installe depuis un navigateur, sans magasin. `npm run export:pages` construit la version web pour un sous-dossier, puis `tools/web/installable.mjs` lui ajoute ce qu'un téléphone demande : un manifeste, des icônes et un service worker (`tools/web/sw.js`).

- À la première visite, l'application et ses polices sont gardées sur le téléphone, environ 4 Mo. Ses douze voix suivent, environ 5 Mo. Elle s'ouvre ensuite sans réseau, et une voix se lit en entier.
- Un téléphone coupe volontiers un long téléchargement quand on change d'application. Ce qui manque est redemandé à l'ouverture suivante et au retour du réseau. Les paramètres disent combien de voix s'écoutent déjà sans réseau.
- Après une première visite très courte, un iPhone oublie parfois que l'application est gardée chez lui, et la prochaine ouverture repasse par le réseau. « Prête » ne s'affiche donc que si l'ouverture en cours est venue du téléphone lui-même. Avant cela, les paramètres demandent de rouvrir HKEYA une fois avec du réseau.
- Un lecteur audio demande le son par morceaux. Le service worker répond par morceaux lui aussi : Safari refuse sinon de lire. Un son dont rien n'est venu en six secondes est demandé d'un bloc.
- Une nouvelle version se télécharge en silence et prend la place de l'ancienne quand on quitte l'application des yeux, jamais pendant une écoute ou un enregistrement. Le nom d'un fichier porte l'empreinte de son contenu : ce qui n'a pas changé n'est pas téléchargé de nouveau. La page porte le nom de sa version : si l'hébergeur rend encore celle d'avant, la nouvelle version attend.
- Safari ne sait pas proposer l'installation. `src/features/install` montre alors les gestes à faire, avec les mots des menus du téléphone. Android et les ordinateurs ont un vrai bouton.
- Expo Router laisse les zones sûres à zéro dans un navigateur. `BrowserInsets.web.tsx` rend celle du bas à la version ouverte depuis son icône, pour que les onglets restent au-dessus du trait d'accueil de l'iPhone.

## Langues et sens de lecture

Le français sert de référence. Une clé oubliée en arabe ou en derja ne compile pas. Le sens de lecture est porté par le style `direction` de la racine, doublé de l'attribut `dir` dans un navigateur, ce qui permet de changer de langue sans redémarrer. Les composants n'utilisent que `start` et `end`, une règle du linter y veille. Le curseur de lecture reste de gauche à droite, comme sur les commandes de musique des téléphones.

Un nom ou un titre écrit par quelqu'un est isolé (`own`) quand il entre dans une phrase : sans cela, un titre français renverrait la ponctuation arabe du mauvais côté. Il porte aussi sa propre langue, pour que le lecteur d'écran prenne la bonne voix.

Ajouter une langue demande un fichier dans `src/i18n/messages` et une entrée dans `locales.ts`. Vérifié en ajoutant une langue d'essai : rien d'autre ne casse à la compilation.

## Sécurité

- Aucune clé secrète dans le code. Seules l'adresse du projet et la clé publique y figurent.
- Chaque table est fermée par défaut. Les privilèges limitent les colonnes, les politiques limitent les lignes.
- Les compteurs, le statut de modération et la date de publication sont écrits par la base seule.
- Les fichiers audio sont dans un compartiment privé. Une adresse d'écoute n'est délivrée que si l'on a le droit de voir l'histoire. **Limite connue** : une adresse déjà donnée reste valable jusqu'à une heure, même si l'histoire est retirée entre-temps, sauf si son fichier est effacé.
- Un envoi s'annonce avant de partir (`announce_recording`), et c'est l'annonce qui se compte : cinq envois inachevés par jour au plus. La voix entendue est celle qui a été publiée. Un fichier remplacé après coup ne s'écoute plus.
- Un nom ne devient public qu'avec une première histoire publique. Connaître l'identifiant d'une personne discrète ne donne pas son nom. Personne ne peut s'appeler HKEYA, même avec un caractère invisible au milieu.
- Une personne bloquée ne suit plus, ne remercie plus et n'envoie plus de notification.
- Vingt histoires et vingt signalements par jour et par compte, comptés par la base sous verrou. Effacer pour republier ne remet pas le compteur à zéro.
- Le jeton de session est dans le trousseau iOS ou le Keystore Android. Une réinstallation repart déconnectée.
- `app.config.js` refuse de construire l'application si une variable publique contient une clé secrète Supabase.
- **À faire avant l'ouverture** : les liens reçus par e-mail passent par `hkeya://`, un schéma que n'importe quelle application peut déclarer. PKCE empêche de se servir d'un lien intercepté, car la moitié du secret ne quitte pas l'appareil. Avec un nom de domaine, des liens vérifiés (Universal Links, App Links) supprimeront l'interception elle-même.
- Autorisations demandées : le micro, au moment d'enregistrer. Rien d'autre.

## Décisions et écarts avec le brief

- **StyleSheet et jetons plutôt que NativeWind.** Le brief laisse le choix. Les carreaux, le mode nuit et l'arabe demandent des styles calculés, et cela évite une dépendance de compilation.
- **Connexion par e-mail uniquement.** Google et Apple demandent des comptes développeur. Il faudra une méthode de plus dans `AuthGateway` et deux boutons sur les écrans de connexion.
- **Pas de notifications push.** Les notifications existent dans l'application. L'envoi sur le téléphone demande des certificats Apple et Google.
- **Pas de transcription automatique.** Une histoire publiée par une personne n'a pas de texte. La colonne `segments` est prête à le recevoir.
- **`tinbase` comme serveur local.** Il exécute les migrations et les règles d'accès sur un vrai moteur Postgres, sans Docker. Il sert aux tests seulement.
