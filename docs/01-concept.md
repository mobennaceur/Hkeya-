# Concept

## Ce qui est su, ce qui est supposé

Le brief décrit l'identité, la palette, les trois langues, la technique et la qualité attendue. Pour la fonction du produit, il renvoie à une « proposition initiale » qui n'était pas jointe.

**Su.** Le nom HKEYA, une application mobile iOS et Android, le marché tunisien, une identité « Tounsi Premium » sans folklore, un usage quotidien, une commercialisation à terme.

**Supposé.** HKEYA répond à une question posée chaque semaine dans toutes les familles : **« Win nemchiw ? », où on va ?** Une première version de l'application, bâtie sur l'idée d'écouter et de raconter, a été écartée par le demandeur.

**Inconnu.** Le modèle économique, les partenaires, le nom de domaine, l'existence d'une marque déposée.

Si HKEYA doit servir à autre chose, le changement touche `src/content`, `src/features/places`, `src/features/outings` et les tables correspondantes. Le design system, les comptes, les langues, la version installable et les essais restent.

## La proposition de valeur

Trouver une sortie en Tunisie, savoir comment la journée va se passer, et partir. L'application remplace trois recherches séparées : quoi voir, combien de route, à quelle heure partir et rentrer.

## Pour qui

- **Une famille ou un groupe d'amis** qui a une voiture et un samedi devant soi. C'est le public principal.
- **Un Tunisien de l'étranger** en vacances, qui veut montrer son pays et n'a plus les habitudes de route.
- **Un visiteur** francophone ou arabophone qui prépare son séjour.

## Fonctionnalités

**Principales**, sans lesquelles le produit n'existe pas :

1. Des idées classées selon le point de départ, la saison et les envies.
2. Une carte, une recherche et des filtres.
3. La page d'un lieu : quoi y faire, quand, combien de temps, à quel tarif.
4. L'organisation d'une journée, avec les horaires calculés.
5. Le carnet : lieux gardés, lieux vus, carte des gouvernorats.

**Secondaires**, qui rendent l'usage durable : le compte, les avis de départ, l'envoi du programme, le calendrier, la proposition d'un lieu, les réglages.

Chacune est décrite dans [08-fonctionnalites.md](08-fonctionnalites.md).

## Parcours

- **Première ouverture.** Une image, un point de départ, des envies : trois écrans, et des idées à portée de route. Les deux derniers peuvent se passer.
- **Une journée en deux appuis.** « Propose-moi une journée », puis « Créer la sortie ». Un lieu, un déjeuner et un deuxième arrêt sont posés, avec leurs heures.
- **Un lieu précis.** Recherche ou carte, page du lieu, « Organiser la sortie ».
- **Le jour même.** L'avis rappelle l'heure du départ, « Ouvrir l'itinéraire » lance Plans, Google Maps ou Waze avec les étapes.
- **Le lendemain.** L'avis propose d'ajouter les lieux vus au carnet. Le gouvernorat se colorie.

## Contraintes tenues

- Tout s'ouvre et s'utilise sans réseau : une sortie se passe souvent loin d'une antenne.
- Rien n'est demandé avant d'avoir donné quelque chose. Le compte sert à retrouver son carnet sur un autre téléphone.
- Un temps de route est une estimation et se présente comme telle. Un tarif ou un horaire qui change n'est pas affirmé : la page dit de vérifier.
- La sécurité passe avant l'envie : frontière, désert, neige, sol qui ne porte pas, chaque page concernée le dit.
- La position du téléphone ne quitte pas l'appareil.

## Pistes écartées

- **Un guide de restaurants et d'hôtels.** Demande des données fraîches chaque semaine, et le terrain est occupé.
- **Un réseau social de sorties.** Vide à l'ouverture, et il faut une modération quotidienne.
- **La réservation d'excursions.** Demande des contrats avec des prestataires. C'est la suite commerciale la plus naturelle une fois l'usage installé.

## Ce qui reste à prouver

L'application n'a encore été montrée à aucun utilisateur. Essai proposé : dix familles pendant trois week-ends. Le concept tient si quatre d'entre elles font au moins une sortie préparée dans HKEYA, et si deux y reviennent d'elles-mêmes.

## Ce qui pourrait échouer

1. **Trente et un lieux s'épuisent vite.** Il en faut une centaine avant une ouverture large. Le parcours « Proposer un lieu » en apporte, une personne doit les vérifier.
2. **Une information fausse gâche une journée.** Chaque affirmation chiffrée a une source dans [10-lieux.md](10-lieux.md). Il faut une relecture par saison.
3. **On prépare la sortie dans un groupe de messages, pas dans l'application.** Le programme part donc en texte simple, lisible sans HKEYA.
