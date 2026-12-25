# État du projet

## Ce qui est fait

**Écouter.** Accueil avec l'histoire du jour, reprise, dernières histoires et question de la semaine. Lecteur plein écran et lecteur replié, texte synchronisé, vitesse, recul et avance de 15 secondes, minuterie, enchaînement, commandes sur l'écran verrouillé. Reprise à l'endroit laissé, depuis n'importe quelle liste. À la fin : remercier, garder, ou passer à la suivante.

**Raconter.** Enregistrement avec pause, retour visuel de la voix, limite de dix minutes, reprise après un appel. Brouillons gardés sur l'appareil, séparés par compte. Fiche avec titre, thème, langue, région, lieu, résumé et visibilité. Modification et suppression. Quitter une prise ou un formulaire modifié se confirme.

**Trouver.** Recherche tolérante aux accents, aux voyelles arabes et aux variantes d'une lettre, dans toutes les langues. Filtres par thème, langue, région, durée et ordre.

**Garder.** Mon mur, histoires gardées, mercis, personnes suivies, notifications dans l'application. Le mur d'un visiteur rejoint son compte à la connexion. Une écoute terminée sans réseau part dès qu'il revient.

**Compte.** Inscription, connexion, mot de passe oublié, confirmation d'adresse, profil, porte à choisir, déconnexion, suppression définitive.

**Protéger.** Signalement d'une histoire ou d'une personne, blocage, mise à l'écart après trois signalements, histoires privées, limites quotidiennes. Côté équipe : une vue de modération et trois commandes.

**Régler.** Trois langues, thème clair, nuit ou selon le téléphone, taille du texte, langues d'écoute, notifications, source des données.

**S'installer sans magasin.** Depuis Safari ou Chrome, avec une icône, le plein écran, l'écoute sans réseau et des mises à jour en silence. Sur Android, un APK natif.

**Marque.** Symbole, lettrages latin et arabe, icônes, écran de démarrage, 81 carreaux, 48 portes, plaques, icônes, polices complétées, catalogue dans l'application.

**Serveur.** Tables, règles, fonctions et stockage Supabase. Adaptateur complet, vérifié par le même contrat que la démonstration.

## Critères d'acceptation du brief

| Critère                    | État        | Ce qui le montre, ou ce qui manque                                                                                                                                                |
| -------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identité visuelle          | Tenu        | Jetons centralisés, catalogue des composants dans l'application                                                                                                                   |
| Design tounsi              | À confirmer | Carreaux, portes et plaques sont reconnaissables ; aucun utilisateur tunisien ne l'a encore dit                                                                                   |
| Navigation                 | Tenu        | Parcours automatiques, liens directs et retour compris                                                                                                                            |
| Interfaces                 | Tenu        | Vingt-et-un écrans, avec leurs états vides, d'attente et d'erreur                                                                                                                 |
| Interactions               | Tenu        | Chaque commande agit ; essais au doigt, au clavier et par lecteur d'écran simulé                                                                                                  |
| Formulaires                | Tenu        | Validés dans l'application, puis par la base                                                                                                                                      |
| Backend                    | Tenu        | Démonstration signalée à l'écran ; Supabase écrit et essayé sur un serveur local                                                                                                  |
| Authentification           | En partie   | Tout fonctionne en local ; l'envoi réel d'un e-mail n'a pas été essayé                                                                                                            |
| Multilingue                | En partie   | Trois langues complètes ; l'arabe et le derja attendent une relecture humaine                                                                                                     |
| Lecture de droite à gauche | Tenu        | Contrôlée dans deux moteurs de navigateur, sur un Android et sur un iPhone simulés                                                                                                |
| iOS                        | En partie   | Application native compilée ; écoute, passage en arabe, enregistrement, compte et publication joués sur un iPhone 17 Pro simulé sous iOS 26.5 ; jamais essayée sur un vrai iPhone |
| Android                    | En partie   | Application native construite ; les mêmes parcours joués sur un téléphone simulé sous Android 14 ; jamais essayée sur un vrai téléphone                                           |
| Performance                | En partie   | Listes, cache et requêtes contrôlés ; démarrage et fluidité jamais mesurés sur un vrai téléphone                                                                                  |
| Sécurité                   | Tenu        | Essais d'intrusion contre la base et le stockage, à rejouer sur le vrai projet                                                                                                    |
| Documentation              | Tenu        | Ce dossier                                                                                                                                                                        |
| Code                       | Tenu        | Types stricts, règles automatiques, tests dont la sensibilité est mesurée                                                                                                         |

## Réel ou simulé

| Élément                              | En démonstration                                   | Avec Supabase                                                         |
| ------------------------------------ | -------------------------------------------------- | --------------------------------------------------------------------- |
| Comptes, mur, réglages, brouillons   | Réels, sur cet appareil                            | Réels, sur le serveur (réglages et brouillons restent sur l'appareil) |
| Enregistrement et réécoute           | Réels                                              | Réels                                                                 |
| Histoires proposées                  | Douze exemples écrits pour HKEYA, voix de synthèse | Celles que les gens publient                                          |
| Conteurs d'exemple                   | Fictifs, signalés comme tels                       | Absents                                                               |
| E-mails                              | Aucun envoi, l'écran le dit                        | Envoyés par Supabase                                                  |
| Première notification de publication | Exemple, signalé                                   | Absente                                                               |

## Ce qui a été vérifié

Exécuté les 24 et 25 décembre 2026, sous Linux avec Node 22, puis à chaque envoi sur les machines de GitHub :

| Contrôle                                                                                                                                                                                | Résultat                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Types, règles de code, format                                                                                                                                                           | Aucune erreur, aucun avertissement          |
| Tests Jest, avec les modules iOS puis Android et le compilateur React                                                                                                                   | 680 réussis sur 680, 340 par plateforme     |
| Défauts introduits exprès dans le code, pour juger ces tests                                                                                                                            | 92 introduits, 92 attrapés                  |
| Intrusions contre la base et le stockage, sur un vrai moteur Postgres local                                                                                                             | 41 essais sur 41, attaques repoussées       |
| Contrat du backend, joué sur l'adaptateur Supabase à travers un serveur HTTP                                                                                                            | 30 réussis sur 30                           |
| Application dans Chrome : tous les écrans, audit axe-core WCAG 2.2 AA, parcours, clavier, micro simulé                                                                                  | 22 réussis sur 22                           |
| Application dans le moteur de Safari (WebKitGTK, sous Linux)                                                                                                                            | 6 réussis sur 6                             |
| Deux personnes à travers le backend local : l'une raconte, l'autre écoute et remercie                                                                                                   | 1 réussi sur 1                              |
| Version installable : installation, sous-dossier, écoute sans réseau, mise à jour, mots des menus                                                                                       | 14 réussis sur 14                           |
| Application Android sur un téléphone simulé : écouter, passer en arabe, raconter, créer un compte, publier                                                                              | 2 parcours réussis sur 2                    |
| Application iPhone sur un téléphone simulé : les mêmes parcours                                                                                                                         | 2 parcours réussis sur 2                    |
| Version installable posée depuis Safari sur un iPhone simulé : gestes affichés en anglais, en français et en arabe, ouverture par l'icône, enregistrement, écoute avec puis sans réseau | Réussi ; six ouvertures sans réseau sur six |

Les écrans passent en français, en arabe et en derja, de 320 à 820 points de large. Un écran de droite à gauche est contrôlé par la position réelle de ses éléments, pas seulement par sa langue.

Les captures des téléphones simulés sont dans les branches `captures-android`, `captures-iphone` et `captures-installation` du dépôt. Elles se refont à chaque changement de l'application.

### Revue

Le rapport complet est dans [08-revue.md](08-revue.md). Cinq relectures indépendantes ont porté sur le comportement natif, la sécurité, l'expérience et les langues, le respect du brief, la qualité du code et des tests. Leurs constats confirmés sont corrigés. Les plus graves :

- sur un téléphone neuf, la première session s'effaçait aussitôt ouverte ;
- sur iPhone, la feuille de signalement ne se serait jamais ouverte depuis le menu ;
- un compte pouvait remplacer le son d'une histoire déjà publiée ;
- trois comptes créés à la minute suffisaient à retirer une histoire du public ;
- une histoire finie sans réseau ne laissait aucun carreau sur le mur d'un membre ;
- l'accueil gardait la date de son ouverture tant que l'application restait en mémoire ;
- dans un navigateur, les rangées arabes restaient dans l'ordre latin ;
- sans réseau et avec un jeton périmé, l'application se croyait déconnectée.

Une seconde relecture a porté sur les enchaînements : réponse tardive, départ pendant un envoi, changement de compte. Ses constats confirmés sont corrigés. Les plus graves :

- quitter l'enregistreur pendant que la prise se rangeait la perdait ;
- sans réseau, la déconnexion attendait près de 25 secondes et le compte restait ouvert ;
- une réponse demandée par une personne pouvait s'écrire dans les listes de la suivante ;
- un refus du serveur passait inaperçu si l'écran s'était refermé entre-temps ;
- déplacer le curseur puis changer d'histoire faisait reparler la première.

## Ce qui n'a pas pu l'être

- **Aucun vrai téléphone.** L'application n'a tourné que sur des téléphones simulés. Restent à constater sur un appareil : lecture écran verrouillé, interruption par un appel, retours tactiles, VoiceOver et TalkBack, démarrage et fluidité.
- **Aucun projet Supabase hébergé.** Les essais portent sur un serveur local compatible, et les requêtes de la base sur un vrai PostgreSQL 16. L'envoi réel d'e-mails reste à essayer.
- **Les voix d'exemple n'ont pas été écoutées.** Elles sont fabriquées par un modèle qui lit l'arabe standard. Leur derja est approximatif.
- **L'arabe et le derja n'ont pas été relus** par une personne dont c'est la langue.
- **La construction par Expo (EAS)** est réglée mais n'a jamais tourné : elle demande un compte Expo.

## Ce qui reste, par ordre d'utilité

1. Essayer sur un vrai iPhone et un vrai Android, avec la liste de [05-publier.md](05-publier.md).
2. Faire relire l'arabe et le derja.
3. Enregistrer de vraies voix et remplacer les exemples.
4. Créer le projet Supabase, brancher l'envoi d'e-mails, désigner la modération.
5. Rédiger les conditions d'utilisation et la politique de confidentialité, puis les relier dans Paramètres.
6. Notifications push.
7. Connexion avec Google et Apple.
8. Transcription des histoires publiées, avec relecture par l'auteur.
9. Partage à un cercle de proches.
10. Mesure d'usage respectueuse : nombre d'écoutes terminées et de publications, sans traceur.

## Limites connues

- Entre deux téléphones du même compte, la position la plus récente gagne. Elle dépend de l'heure de chaque téléphone.
- Une adresse d'écoute déjà donnée reste valable jusqu'à une heure, même si l'histoire est retirée entre-temps.
- La reprise d'un enregistrement après une fermeture forcée de l'application en pleine prise n'est pas possible : la prise en cours est perdue. Une prise terminée ne l'est jamais.
- L'iPad affiche la version iPhone.
- `npm audit` signale quatre paquets de tiers, relevés le 25 décembre 2026 : `minimatch` et `glob` ne servent qu'à construire et à tester ; `css-what` et `domutils` viennent avec `react-native-svg`, qui ne les emploie que pour lire un fichier SVG contenant du CSS. L'application n'en lit aucun. npm n'en propose pas de correctif compatible avec Expo SDK 58.
- Dans un navigateur, un enregistrement prend le format que celui-ci sait écrire. Un autre navigateur peut ne pas savoir le relire.
- La version installée depuis Safari garde ses comptes, ses prises et son mur dans le navigateur du téléphone. Effacer les données de Safari ou retirer l'icône les efface aussi, tant qu'aucun serveur n'est branché.
- Après une première visite très courte, un iPhone peut redemander le réseau à la deuxième ouverture de la version installée. Les paramètres disent quand elle s'ouvre et s'écoute sans réseau.
