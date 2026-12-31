# État du projet

Version 2, 31 décembre 2026. La version 1, une application pour écouter et raconter, a été écartée le même jour. Son code reste dans l'historique du dépôt.

## Ce qui fonctionne

Trouver un lieu, organiser une journée, garder la trace : les trois usages marchent de bout en bout, sans compte et sans réseau. Le détail est dans [08-fonctionnalites.md](08-fonctionnalites.md), la réponse au brief dans [09-exigences.md](09-exigences.md).

## Réel ou simulé

|                               | En démonstration, aujourd'hui en ligne | Avec Supabase                        |
| ----------------------------- | -------------------------------------- | ------------------------------------ |
| Lieux, textes, temps de route | Réels                                  | Réels                                |
| Images des lieux              | Dessins, signalés comme tels           | Dessins, signalés comme tels         |
| Sorties, carnet, réglages     | Réels, sur cet appareil                | Réels, sur le serveur avec un compte |
| Compte                        | Sur cet appareil, l'écran le dit       | Réel                                 |
| Proposition d'un lieu         | Reste sur l'appareil, l'écran le dit   | Reçue par l'équipe                   |
| E-mails                       | Aucun, l'écran le dit                  | Envoyés par Supabase                 |

## Ce qui a été vérifié

Le 31 décembre 2026, sous Linux avec Node 22 :

| Contrôle                                                                                                                                 | Résultat                                |
| ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Types, règles de code, format                                                                                                            | Aucune erreur                           |
| Tests unitaires et parcours d'écrans, avec les modules iOS puis Android                                                                  | 614 réussis sur 614, 307 par plateforme |
| Attaques contre la base : lire, modifier ou effacer ce qui est à un autre, dépasser une limite                                           | 22 essais, 22 repoussés                 |
| Contrat des données, joué sur l'adaptateur Supabase à travers un serveur local, puis sur la démonstration                                | 23 réussis sur 23, puis 25 sur 25       |
| Tous les écrans et toutes les feuilles dans Chrome : trois langues, clair et nuit, de 320 à 820 points, texte très grand, audit axe-core | 15 inspections réussies sur 15          |
| Parcours complets dans Chrome : première ouverture, carte, recherche, clavier, calendrier, position, langue                              | 7 réussis sur 7                         |
| Parcours des téléphones simulés, rejoués dans Chrome                                                                                     | 2 réussis sur 2                         |
| Moteur de Safari (WebKitGTK)                                                                                                             | 5 réussis sur 5                         |
| Deux personnes sur un serveur local : le carnet suit la première, la seconde n'en voit rien                                              | 2 réussis sur 2                         |
| Version installable : installation, sous-dossier, ouverture sans réseau, reprise, mise à jour, remplacement de la version 1              | 14 réussis sur 14                       |

### Sur un iPhone simulé, avec le vrai Safari

GitHub installe HKEYA sur un iPhone 17 Pro simulé, sous iOS 26, en suivant les étapes que la page affiche. Le 31 décembre 2026, sur deux machines : l'icône s'ajoute à l'écran d'accueil, HKEYA s'ouvre en plein écran, une sortie créée se retrouve à la réouverture, tout s'ouvre encore serveur arrêté, et « Calendrier » ouvre la fiche de l'événement avec ses deux rappels. Clavier ouvert, le champ où l'on écrit reste visible, et la page reprend sa place ensuite. Les mots cités dans les étapes sont ceux que l'iPhone affiche en français, en anglais et en arabe.

### Temps d'ouverture

Mesurés dans Chrome sur la version en ligne, entre l'appui et le titre de l'accueil. Le symbole de HKEYA s'affiche avant, en moins de 0,4 s.

|                                                | Première ouverture | Suivantes |
| ---------------------------------------------- | ------------------ | --------- |
| Ordinateur                                     | 0,7 s              | 0,3 s     |
| Processeur ralenti 4 fois, 4G lente (1,6 Mb/s) | 6 s                | 0,9 s     |

La première ouverture télécharge 0,8 Mo. Les images suivent, 2,3 Mo, et servent ensuite sans réseau.

L'application Android native, elle, met entre 1,8 et 3,4 s à s'ouvrir sur un téléphone simulé, 2,3 s en médiane : 70 ouvertures à froid, données effacées à chaque fois. Aucun de ces chiffres ne remplace une mesure sur un vrai téléphone.

### Défauts trouvés par ces essais, et corrigés

- Rouverte dans la minute, l'application montrait une copie d'avant le dernier réglage d'une sortie, et le réglage suivant effaçait le précédent.
- Une réponse du serveur en retard pouvait effacer un prénom ajouté entre-temps.
- La note d'une sortie perdait des lettres quand on tapait vite.
- Glisser la carte en partant d'un repère ouvrait ce repère.
- Remplacer la version 1 sur un téléphone où elle était installée se bloquait.
- En arabe et en derja, les deux points d'un « ي » final disparaissaient sous les boutons, les onglets et les noms de lieux. Une inspection compare désormais l'encre de chaque texte à son cadre, sur tous les écrans.
- Dans les applications natives, un titre perdait ce qui sort de sa ligne : le haut des lettres sur iPhone, les points et les hamzas des titres arabes sur Android. Vu sur les captures des deux téléphones simulés.
- Dans l'application iPhone native, le clavier cachait la note qu'on écrivait. La page descend maintenant jusqu'au champ.
- Un réglage illisible gardé par le téléphone fermait l'application à chaque ouverture. Il laisse maintenant la place au réglage d'origine.
- Sur un petit écran, le texte d'ouverture passait sur la porte. À Sidi Bou Saïd, le nom calligraphié la recouvrait : l'image a été refaite avec du mur libre au-dessus.
- « 13 h 45 » pouvait se couper en fin de ligne.

## Ce qui n'a pas pu l'être

- **Aucun vrai téléphone.** Restent à constater : le clavier, la position, les retours tactiles, VoiceOver et TalkBack, la fluidité.
- **Aucun projet Supabase hébergé.** Les essais portent sur un serveur local compatible. L'envoi réel d'e-mails reste à essayer.
- **L'arabe et le derja n'ont pas été relus** par une personne dont c'est la langue.
- **Les textes des lieux** ont des sources pour leurs dates et leurs chiffres. Les appréciations (durée, difficulté, enfants) n'ont pas été confirmées sur place.
- **La construction par Expo (EAS)** est réglée mais n'a jamais tourné : elle demande un compte Expo.
- **Aucun utilisateur** n'a encore essayé l'application.

## Ce qui reste, par ordre d'utilité

1. Essayer sur un vrai iPhone et un vrai Android, avec la liste de [05-publier.md](05-publier.md).
2. Confirmer la fonction de l'application, ou en donner une autre.
3. Faire relire l'arabe, le derja et les pages des lieux.
4. Ajouter des lieux : il en faut une centaine avant une ouverture large.
5. Créer le projet Supabase et brancher l'envoi d'e-mails.
6. Rédiger la politique de confidentialité et ouvrir une adresse de contact.
7. Notifications sur le téléphone, connexion avec Google et Apple.
8. Partager une sortie à plusieurs, chacun cochant ce qu'il apporte.

## Limites connues

- La version installée depuis Safari garde le carnet dans le navigateur du téléphone. Effacer les données de Safari ou retirer l'icône les efface aussi, tant qu'aucun serveur n'est branché.
- Entre deux téléphones du même compte, la dernière version enregistrée d'une sortie remplace l'autre en entier.
- Avec un compte et sans réseau, un réglage attend le retour du réseau tant que l'application reste ouverte, et le message le dit. Fermée avant, il est perdu. Sans compte, tout s'enregistre sur l'appareil, réseau ou non.
- Les temps de route ne connaissent ni la circulation ni les travaux.
- Le tour du trajet s'ouvre dans Google Maps, qui accepte neuf étapes. Les autres applications ne reçoivent qu'un lieu à la fois.
- `npm audit` signale des paquets de tiers qui ne servent qu'à construire et à tester, ou que l'application n'emploie pas. Aucun correctif compatible avec Expo SDK 58 n'était proposé au 31 décembre 2026.
