# Fonctionnalités, une par une

Pour chacune : à quoi elle sert, le chemin, ce que l'écran permet, les données, les états et les erreurs. Les textes exacts sont dans `src/i18n/messages`.

## Première ouverture

**But.** Comprendre en une phrase, puis donner des idées utiles dès le premier écran.

**Chemin.** Image et promesse, « Tu pars d'où ? », « Qu'est-ce qui te fait sortir ? », accueil. Un lien reçu s'ouvre sans passer par ces étapes.

**Écran.** Choix de la langue, liste des 24 gouvernorats avec recherche, position du téléphone, six envies. Le départ et les envies se passent ou se changent plus tard dans les réglages.

**Données.** Langue, gouvernorat ou position, envies. Sur l'appareil seulement.

**États et erreurs.** Position refusée : la liste reste là et le dit. Position hors de Tunisie : on demande d'où l'on partira. Recherche en cours : le bouton l'annonce.

## Découvrir

**But.** Proposer sans attendre une question.

**Écran.** Date et point de départ, recherche, raccourcis (à moins d'une heure, en famille, gratuit, de saison), prochaine sortie, idée du jour, « Propose-moi une journée », lieux à moins d'une heure trente, lieux de saison, envies.

**Règle.** Un lieu monte s'il plaît, si c'est la saison et s'il n'est pas trop loin. Il descend s'il est déjà vu. Les points sont dans `src/features/places/rank.ts`. L'idée du jour reste la même toute la journée et change le lendemain.

**Données.** Le catalogue livré avec l'application, les réglages, le carnet.

**États.** Une rangée sans résultat disparaît. Rien ne dépend du réseau.

## Carte, recherche et filtres

**But.** Voir ce qu'il y a autour, ou retrouver un nom.

**Écran.** Carte de la Tunisie que l'on déplace et que l'on agrandit au doigt, à la molette ou par les boutons. Les repères trop proches se réunissent. Un appui ouvre la fiche du lieu en bas de l'écran. La même sélection se lit en liste.

**Recherche.** Par nom, ville, envie ou activité, dans les trois langues à la fois. Les accents, les voyelles arabes et les variantes d'une lettre ne gênent pas : « ڨابس » trouve « قابس ».

**Filtres.** Envie, temps de route, gouvernorat, gratuit, avec des enfants, sans grande marche, agréable ce mois-ci. Le bouton annonce combien de lieux restent.

**États.** Aucun lieu : l'écran propose d'effacer les filtres.

## Page d'un lieu

**But.** Décider en trente secondes.

**Écran.** Image et nom calligraphié, temps de route, durée sur place, meilleur moment, texte, trois choses à faire, conseil, mois favorables, heure du coucher du soleil le jour même, lieux voisins.

**Actions.** Organiser la sortie, ouvrir l'itinéraire dans Plans, Google Maps ou Waze, garder, partager, dire « J'y suis allé », voir des photos.

**Erreurs.** Une adresse inconnue mène à un écran qui l'explique et ramène à l'accueil. Une application de carte absente ouvre la version web.

## Organiser une sortie

**But.** Savoir comment la journée va se passer avant de partir.

**Chemin.** Depuis un lieu, depuis « Propose-moi une journée » ou depuis l'onglet Sorties. Jour, heure de départ, « Créer la sortie ». La suite se règle sur la page de la sortie.

**Écran.** Trajet sur une carte, déroulé heure par heure, lieux et pauses à ajouter, durée de chaque étape, ordre des étapes, prénoms, liste à emporter, note, nom de la sortie.

**Règles.** Huit étapes au plus. L'heure d'arrivée suit la route puis le temps sur place. Au-delà de 22 h ou de sept heures de route, l'application conseille de dormir sur place. Si un autre ordre raccourcit la route, elle le propose. Le premier départ est choisi pour arriver au bon moment.

**Actions.** Envoyer le programme en texte, le mettre au calendrier avec deux rappels, ouvrir l'itinéraire complet, supprimer après confirmation.

**Données.** Une sortie s'enregistre une demi-seconde après le dernier geste, et tout de suite quand on quitte l'écran.

**Erreurs.** Sans réseau, avec un compte, le réglage reste à l'écran et part au retour du réseau : un message le dit. Une écriture refusée s'explique et l'écran revient à ce que la source connaît. Une réponse en retard n'efface jamais un geste plus récent. Une sortie supprimée ailleurs affiche un écran qui le dit.

## Sorties

**But.** Retrouver ce qui est prévu et ce qui est passé.

**Écran.** Les sorties à venir, la plus proche en tête, puis les passées. Vide, l'écran invite à en organiser une.

## Carnet

**But.** Garder la trace et donner envie de compléter la carte.

**Écran.** Carte des gouvernorats visités, puis trois listes : gardés, visités avec date et note, proposés.

**États.** Chaque liste vide dit comment la remplir.

## Proposer un lieu

**But.** Agrandir le catalogue avec ceux qui connaissent le pays.

**Écran.** Nom, gouvernorat, envie, raison d'y aller. Le brouillon reste si l'on quitte l'écran, et la sortie se confirme.

**Règles.** Vingt caractères au moins pour la raison, dix propositions par jour. Une proposition reçue peut se retirer.

**Limite dite à l'écran.** En démonstration, la proposition reste sur l'appareil et personne ne la reçoit. Avec un serveur, un compte est demandé pour pouvoir répondre.

## Avis

**But.** Partir à l'heure, puis remplir le carnet.

**Règle.** La veille et le jour même, l'heure du départ et ce qui reste à préparer. Le lendemain, l'ajout des lieux vus. La réponse à une proposition. Tout se calcule sur l'appareil : rien à autoriser, rien à envoyer.

**Limite dite à l'écran.** Les avis s'affichent dans HKEYA. Pour une alarme sur le téléphone, il faut mettre la sortie au calendrier.

## Compte

**But.** Retrouver son carnet sur un autre téléphone.

**Écran.** Inscription, connexion, mot de passe oublié, nouveau mot de passe, confirmation d'adresse, prénom, déconnexion, suppression définitive.

**Règles.** Les champs se vérifient un par un. Le mot de passe demande huit caractères dont un chiffre. À l'ouverture d'un compte, les sorties et le carnet du visiteur le rejoignent. Une déconnexion efface de l'appareil ce qui vient du compte, même sans réseau.

**Erreurs.** Identifiants faux, adresse déjà prise, adresse à confirmer, lien périmé, réseau absent : une phrase pour chacun.

## Réglages

Point de départ, envies, langue, apparence claire ou nuit, taille du texte, avis, compte, source des données, coupure réseau simulée en démonstration, effacement complet, version, crédits. Tout s'applique tout de suite, sans redémarrage, y compris le passage à l'arabe.

## Installation et absence de réseau

**But.** Une icône sur l'écran d'accueil et une application qui s'ouvre partout.

**Écran.** « Installer HKEYA » montre les gestes sur iPhone et ouvre la fenêtre du navigateur ailleurs. Les réglages disent si l'ouverture sans réseau est prête, et combien d'images sont déjà gardées.
