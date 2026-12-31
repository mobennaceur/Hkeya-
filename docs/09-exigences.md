# Exigences du brief et réponses

Chaque ligne reprend une demande des deux briefs. **Fait** veut dire vérifié par un essai qui se rejoue. **En partie** et **À faire** disent ce qui manque.

## Règles du projet

| Demande                                         | Réponse                                                                                            | État      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------- |
| Conserver le concept initial                    | La proposition initiale n'était pas jointe. Hypothèse documentée : [01-concept.md](01-concept.md)  | En partie |
| Documenter les hypothèses et poursuivre         | Même document, avec ce qui change si la fonction est autre                                         | Fait      |
| Aucun bouton sans action                        | Chaque commande est jouée dans les tests d'écrans ou dans Chrome                                   | Fait      |
| Aucune fonction principale à l'état de maquette | Trouver, organiser et garder fonctionnent et s'enregistrent                                        | Fait      |
| Ne pas surcharger, ne pas dupliquer             | Une bibliothèque de composants, aucun écran sans usage                                             | Fait      |
| iOS et Android                                  | Même code, tests avec les modules de chaque plateforme, compilation des deux                       | Fait      |
| Pas de site transposé sur mobile                | Application React Native ; la version web est la même application, installée sur l'écran d'accueil | Fait      |

## Direction artistique et marque

| Demande                                           | Réponse                                                             | État                             |
| ------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------- |
| Sept couleurs officielles et leurs rôles          | `palette.ts`, seul fichier où une couleur s'écrit                   | Fait                             |
| Bleu identifiable sans être omniprésent           | Titres, navigation et une carte ; fonds clairs partout ailleurs     | Fait                             |
| Fonds clairs, espaces, ombres légères             | Jetons d'espace, de rayon et une seule ombre                        | Fait                             |
| Portes bleues, médina, céramique, calligraphie    | Porte du logo, images des lieux, motif en trait, noms calligraphiés | Fait                             |
| Ni folklore, ni carte postale, ni dessin enfantin | Images 3D sobres, une lumière, une palette                          | À confirmer par des utilisateurs |
| Illustrations originales                          | 31 lieux et une image d'ouverture, dessinés pour HKEYA              | Fait                             |
| Logo principal, logo simplifié, icône             | `assets/brand`                                                      | Fait                             |
| Deux typographies, compatibles avec l'arabe       | Zain pour l'interface, Aref Ruqaa pour les noms de lieux            | Fait                             |
| Système d'icônes                                  | 50 icônes au même trait                                             | Fait                             |
| Jetons centralisés, composants réutilisables      | [03-design-system.md](03-design-system.md)                          | Fait                             |

## Écrans et parcours

| Demande                       | Réponse                                                                                     | État |
| ----------------------------- | ------------------------------------------------------------------------------------------- | ---- |
| Écran de démarrage            | Logo sur blanc cassé, sans éclair entre lui et l'application                                | Fait |
| Présentation                  | Une image, deux questions, que l'on peut passer                                             | Fait |
| Inscription, connexion        | Formulaires validés champ par champ                                                         | Fait |
| Récupération du mot de passe  | Demande, lien, nouveau mot de passe ; en démonstration, l'écran dit qu'aucun e-mail ne part | Fait |
| Accueil, navigation           | Quatre onglets                                                                              | Fait |
| Recherche et filtres          | Trois langues à la fois, sept filtres                                                       | Fait |
| Page de détail                | Page d'un lieu, page d'une sortie                                                           | Fait |
| Profil                        | Carnet et prénom                                                                            | Fait |
| Réglages et préférences       | Départ, envies, langue, apparence, taille du texte, avis, données                           | Fait |
| Notifications                 | Avis dans l'application, calculés sur l'appareil ; rappels par le calendrier                | Fait |
| États vides, attente, erreurs | Sur chaque écran qui peut en avoir, avec un geste pour en sortir                            | Fait |
| Parcours courts               | Une journée organisée en deux appuis depuis l'accueil                                       | Fait |

## Langues

| Demande                             | Réponse                                                                  | État    |
| ----------------------------------- | ------------------------------------------------------------------------ | ------- |
| Français, arabe, derja              | Tous les textes et les 31 lieux dans les trois                           | Fait    |
| Lecture de droite à gauche          | Page, icônes, listes et gestes retournés ; la carte garde l'est à droite | Fait    |
| Changer de langue dans les réglages | Tout de suite, sans redémarrage                                          | Fait    |
| Aucun texte dans les composants     | Une clé oubliée ne compile pas                                           | Fait    |
| Qualité de l'arabe et du derja      | Écrits sans relecture par une personne dont c'est la langue              | À faire |

## Technique et données

| Demande                                            | Réponse                                                  | État       |
| -------------------------------------------------- | -------------------------------------------------------- | ---------- |
| React Native, Expo, TypeScript strict, Expo Router | SDK 58                                                   | Fait       |
| StyleSheet et jetons                               | Oui, sans NativeWind                                     | Fait       |
| TanStack Query, Zustand, React Hook Form, Zod      | Oui                                                      | Fait       |
| ESLint, Prettier, tests automatisés                | `npm run check`                                          | Fait       |
| Supabase, PostgreSQL, Auth, RLS                    | Schéma, fonctions et règles, essayés sur un moteur local | Fait       |
| Supabase hébergé                                   | Aucun projet fourni : reste à créer et à brancher        | À faire    |
| Supabase Storage                                   | Écarté : aucune image n'est envoyée par une personne     | Sans objet |
| Couche de démonstration explicite                  | Même contrat que le serveur, signalée à l'écran          | Fait       |
| Aucune clé secrète dans l'application              | La construction s'arrête si elle en trouve une           | Fait       |
| Personne ne lit les données d'un autre             | Attaques jouées contre la base à chaque envoi            | Fait       |
| Erreurs compréhensibles                            | Une phrase par cause, avec le geste à faire              | Fait       |

## Mouvement, performance, accessibilité

| Demande                                         | Réponse                                                                                  | État      |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------- | --------- |
| Transitions, retour des boutons, retour tactile | Quatre durées, aucune au-dessus de 300 ms ; réglage « réduire les animations » respecté  | Fait      |
| Démarrage, fluidité                             | Mesurés dans un navigateur ralenti, pas sur un vrai téléphone : [06-etat.md](06-etat.md) | En partie |
| Cache et connexions instables                   | Copie sur l'appareil, lecture relue derrière, version web utilisable sans réseau         | Fait      |
| Images optimisées                               | WebP en deux tailles, 2,3 Mo pour les 31 lieux                                           | Fait      |
| Contrastes, taille du texte, noms lus           | Contrastes mesurés, texte jusqu'à 1,3, audit axe-core sur chaque écran                   | Fait      |
| Tailles d'écran                                 | De 320 à 820 points                                                                      | Fait      |

## Livraison

| Demande                                                  | Réponse                                                                                  | État      |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------- |
| README, installation, variables, lancement, construction | [README](../README.md), [05-publier.md](05-publier.md)                                   | Fait      |
| Configuration Supabase                                   | [04-supabase.md](04-supabase.md)                                                         | Fait      |
| Documentation technique                                  | [02-architecture.md](02-architecture.md), [08-fonctionnalites.md](08-fonctionnalites.md) | Fait      |
| iOS testé                                                | Téléphone simulé et moteur de Safari ; un vrai iPhone reste à essayer                    | En partie |
| Android testé                                            | Téléphone simulé ; un vrai téléphone reste à essayer                                     | En partie |
| Limites dites                                            | [06-etat.md](06-etat.md)                                                                 | Fait      |
