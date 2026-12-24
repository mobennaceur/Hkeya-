# Concept et hypothèses

## Le problème posé

Le brief demande une application complète nommée HKEYA, à l'identité tunisienne contemporaine. Il décrit l'exigence de qualité, la palette, les langues et la technique. Il renvoie à une « proposition initiale » pour la fonction du produit. Cette proposition n'était pas jointe et n'a pas été retrouvée.

**Su.** Le nom (حكاية, une histoire, un conte), la palette, les trois langues, la technologie, l'exigence d'une vraie application et d'un mode démonstration explicite.

**Supposé.** Le nom dit la fonction : HKEYA sert à écouter et à raconter des histoires. Le public visé est tunisien, en Tunisie et à l'étranger. Le premier contact doit fonctionner sans compte et sans contenu fourni par un tiers.

**Inconnu.** Le modèle économique, les partenaires, le nom de domaine, l'existence d'une marque déposée.

## Le choix retenu

HKEYA est une application **audio d'abord**. On écoute des histoires tunisiennes, courtes, dites par ceux qui les portent, avec un texte synchronisé quand il existe. On raconte la sienne en appuyant sur une porte.

Trois objets portent l'identité et la fonction à la fois :

- **une histoire est un carreau** de céramique. Il se peint pièce par pièce pendant l'écoute, puis se pose sur « Mon mur ». L'avancement devient visible sans barre ni score ;
- **une personne est une porte** cloutée, générée à partir de son compte. Aucune photo à téléverser, aucune image à modérer ;
- **un lieu est une plaque de rue** émaillée, en arabe et en français.

## Les autres lectures étudiées

| Lecture du nom                        | Atout                                                    | Raison de l'écarter en premier                                 |
| ------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------- |
| Écouter et raconter de vive voix      | Fidèle au nom, à la tradition orale et aux trois langues | Retenue                                                        |
| Mémoire familiale privée              | Émotion forte, peu de modération                         | Usage rare, vide à l'ouverture. **Solution de repli**          |
| Carte des histoires d'un lieu         | Bel objet, tourisme                                      | Demande beaucoup de contenus localisés dès le départ           |
| Contes du soir pour enfants           | Usage quotidien                                          | Règles strictes sur les données des mineurs                    |
| Réseau social de textes               | Simple à produire                                        | Marché encombré, perd la voix et le derja, peu écrit           |
| Conteur par intelligence artificielle | Contenu illimité                                         | Contredit la promesse : des histoires portées par des gens     |
| Agrégateur de podcasts                | Contenu existant                                         | Droits à négocier, peu de différence avec les lecteurs actuels |

**Quand basculer sur le repli.** Si les premiers testeurs écoutent mais ne racontent que pour leur famille. Le lecteur, l'enregistreur, les brouillons et le modèle de données restent identiques. Il suffit de rendre « Moi uniquement » le choix par défaut et d'ajouter le partage à un cercle.

## Ce qui a été mis à l'épreuve

| Affirmation                                                                                  | Essai                                               | Résultat                                                                                              |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| On écoute une histoire en quatre appuis après la première ouverture, sans compte             | Parcours automatique dans le moteur de Safari       | Validé : trois appuis jusqu'à l'accueil, un pour écouter                                              |
| Une histoire privée reste inaccessible à un autre compte, même en appelant l'API directement | 27 essais d'intrusion contre la base et le stockage | Validé sur un backend local compatible, à rejouer sur le vrai projet                                  |
| L'interface arabe et derja tient sans débordement de 320 à 820 points                        | Tous les écrans, trois langues, texte très grand    | Validé                                                                                                |
| Une prise de dix minutes pèse moins de 25 Mo                                                 | Calcul : 64 kbit/s pendant 600 s donnent 4,8 Mo     | Calculé, à mesurer sur téléphone                                                                      |
| L'application démarre, joue et enregistre sur un iPhone et un Android réels                  | Impossible ici : ni Mac, ni SDK Android             | **À faire**, voir [05-publier.md](05-publier.md)                                                      |
| Les gens ont envie de raconter, pas seulement d'écouter                                      | Aucun utilisateur interrogé                         | **À faire** : dix testeurs pendant une semaine. Seuil proposé : quatre publient au moins une histoire |

## Si le projet échouait dans six mois

1. **Personne ne raconte.** La question de la semaine donne un point de départ, le mode « Moi uniquement » enlève la peur du public. Il faudra tout de même vingt à trente vraies histoires avant l'ouverture, enregistrées avec des proches ou une association.
2. **Un contenu blessant ou illégal circule.** Trois signalements retirent une histoire en attendant une vérification humaine. Quelqu'un doit être chargé de cette vérification chaque jour.
3. **La voix de synthèse déçoit.** Elle lit l'arabe standard et approche le derja. Elle sert de démonstration. Les douze histoires d'exemple doivent être remplacées par de vraies voix avant toute ouverture publique.

## Voisins repérés

Inkyfada (« Ija Ya Zmen », podcasts d'histoire), Livox (livres audio) et Hakawati (contes) couvrent des terrains proches. Aucune application nommée HKEYA n'est apparue dans les recherches. Une vérification auprès de l'INNORPI et des magasins d'applications reste nécessaire avant de communiquer sur le nom.
