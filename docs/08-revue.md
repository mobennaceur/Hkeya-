# Revue

Relecture du code, du schéma Supabase, des textes et du respect du brief, le 24 décembre 2026.

Cinq relectures indépendantes ont porté sur le comportement natif, la sécurité, l'expérience et les langues, le brief, la qualité du code et des tests. Trois autres ont ensuite attaqué les corrections : la base, les langues, les enchaînements. Un constat n'a été retenu qu'une fois reproduit, et sa correction n'a été acceptée qu'avec un essai qui échoue sans elle.

## Appréciation d'ensemble

HKEYA peut être mise entre les mains d'un petit groupe. Elle ne peut pas encore ouvrir au public : ses voix sont de synthèse, son arabe et son derja n'ont pas été relus par une personne dont c'est la langue, aucun serveur n'est branché et personne ne modère.

Le point le plus solide est la séparation entre les écrans et les données, avec un même contrat joué sur les deux adaptateurs. Le plus fragile est ce qui ne se voit que sur un vrai téléphone : écran verrouillé, appel entrant, retours tactiles.

## Constats critiques

Tous corrigés.

1. **Une prise de voix se perdait** si la personne quittait l'enregistreur pendant qu'elle se rangeait. L'écran reste maintenant verrouillé une seconde de plus, et la prise attend dans les brouillons. `src/app/record.tsx`, `tests/screens/record.test.tsx`.
2. **Un compte pouvait changer le son d'une histoire déjà publiée.** Un fichier remplacé après la publication ne s'écoute plus. `supabase/migrations/20261224090400_storage.sql`.
3. **Trois comptes créés à la minute faisaient disparaître une histoire du public.** Un compte récent ne compte plus dans la mise à l'écart, et une histoire relue par l'équipe n'est pas reprise. `supabase/migrations/20261224090100_rules.sql`.
4. **La base acceptait des mégaoctets dans un titre**, faits d'espaces ou de caractères invisibles que l'application retirait avant de compter. La longueur brute est bornée elle aussi. `supabase/migrations/20261224090000_tables.sql`.
5. **Sur un téléphone neuf, la première session s'effaçait** aussitôt ouverte. `src/services/supabase/sessionStorage.ts`.
6. **Sur iPhone, signaler, bloquer ou supprimer depuis un menu ne s'ouvrait jamais** : iOS refuse une feuille pendant qu'une autre se ferme. Une seule feuille porte maintenant toutes les étapes.

## Constats importants

Tous corrigés, regroupés par sujet.

**Changer de personne.** Une réponse demandée par un compte pouvait s'écrire dans les listes du suivant. Une écoute pouvait partir avec la session d'un autre. Sans réseau, la déconnexion attendait près de 25 secondes et laissait le compte ouvert.

**Écouter.** Ce que le lecteur disait de l'histoire précédente était porté au compte de la nouvelle. Un son long à venir repartait de zéro et effaçait l'endroit où la personne s'était arrêtée. Une histoire finie sans réseau ne posait aucun carreau.

**Se croire entendu.** Un refus du serveur restait muet si l'écran s'était refermé. Un brouillon renvoyé après correction publiait l'ancien texte. Un envoi en cours pouvait être effacé depuis le profil.

**Le temps qui passe.** Le compilateur React gardait la date et l'heure de l'ouverture : l'histoire du jour, le bonjour et les « il y a cinq minutes » ne bougeaient plus.

**La base.** Un signalement disparaissait avec le compte qui l'avait envoyé. Suivre une personne discrète révélait son nom. La limite d'envois se contournait : le stockage pouvait servir de disque gratuit. La recherche ralentissait avec le nombre d'histoires.

**Les langues.** Près de quarante passages en arabe et en derja étaient faux ou ambigus, dont le texte du micro et celui d'une prise abandonnée. Les pluriels arabes au-delà de cent étaient faux. Dans un navigateur, les rangées arabes restaient dans l'ordre latin.

## Constats mineurs

Corrigés : focus perdu après la fermeture d'une feuille, message caché derrière le lecteur sur iPhone, contours de commandes trop pâles, commandes serrées à 320 points de large, deux boutons sans effet dans le catalogue de développement, vitesse de lecture oubliée après un appel.

Vus ensuite sur les téléphones simulés, et corrigés : en arabe, un interrupteur éteint semblait allumé sur un iPhone réglé dans une autre langue ; sur Android, après un passage à l'arabe, la rangée de filtres restait à son autre bout ; un lecteur d'écran disait deux fois le nom d'un champ.

Vus en relisant chaque écran en grand le 25 décembre, et corrigés : sur Explorer et dans les feuilles, une bande vide coupait la liste avant le bord ; des boutons discrets étaient décalés de leur colonne ; la salutation de l'accueil coupait les noms longs ; une histoire du Kef répétait « Le Kef » à côté de sa plaque ; un carreau de la couleur de la page perdait son bord ; au clavier, le cadre de la barre de temps barrait les minutes ; deux erreurs de formulaire sur trois n'avaient que la couleur pour se signaler ; en démonstration, « Mot de passe oublié » promettait un e-mail et ne disait qu'après coup qu'aucun ne part. Sur iPhone, la zone du trait d'accueil était comptée deux fois au-dessus des onglets, et oubliée dans la version installée depuis Safari, où les libellés des onglets descendaient dessous. Le premier défaut a maintenant son contrôle, joué sur tous les écrans.

## Ce qui reste ouvert, en connaissance de cause

- Une adresse d'écoute déjà donnée sert encore jusqu'à une heure après le retrait d'une histoire, sauf si son fichier est effacé.
- Les liens reçus par e-mail passent par `hkeya://`, que n'importe quelle application peut déclarer. PKCE empêche de se servir d'un lien intercepté. Des liens vérifiés demandent un nom de domaine.
- Entre deux téléphones du même compte, la position la plus récente gagne, à l'heure de chaque téléphone.
- Fermer l'application de force pendant une prise la perd. Une prise terminée ne se perd jamais.

## Questions pour le propriétaire

1. Le brief renvoyait à une proposition initiale qui n'était pas jointe. Écouter et raconter des histoires est-il bien le produit voulu ? Le repli, une mémoire de famille privée, est décrit dans [01-concept.md](01-concept.md).
2. Qui modère, et à quelle heure ?
3. Quel nom de domaine ? L'identifiant `app.hkeya.mobile`, les liens partagés et les e-mails en dépendent.
4. Qui prête les premières vraies voix ?
