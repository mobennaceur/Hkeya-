# Les lieux et leurs sources

Trente et un lieux, au moins un par gouvernorat. Les textes sont dans `src/content/places.ts`, en français, en arabe et en derja.

## Règles d'écriture

- Une date ou un chiffre a une source ci-dessous. Sans source, la phrase reste générale.
- Un horaire ou un tarif change : la page dit « payant », « gratuit » ou « tarif à vérifier », jamais un prix.
- Un risque se dit dans le conseil : frontière, neige, désert, marches sans rampe, sol qui ne porte pas.

## Ce qui a été vérifié le 31 décembre 2026

**Sidi Bou Saïd.** Décret de protection de 1915 et inscription au patrimoine mondial en juillet 2026 : [Unesco, décision](https://whc.unesco.org/fr/decisions/9169/), [allAfrica](https://fr.allafrica.com/stories/202607270355.html).

**Médina de Tunis, Carthage, Ichkeul, Kairouan, Dougga, Djerba.** Années d'inscription, 1979, 1979, 1980, 1988, 1997 et 2023 : [Unesco, liste de la Tunisie](https://whc.unesco.org/fr/list/cid=31&l=fr&id_states=ly,mr,tn&order=year), [allAfrica](https://fr.allafrica.com/stories/202604180009.html).

**El Jem.** IIIe siècle, 35 000 spectateurs : [Unesco](https://whc.unesco.org/fr/list/038/). La page écrit « plus de trente mille ».

**Zaghouan.** Aqueduc de 132 km et Temple des Eaux : [Unesco, liste indicative](https://whc.unesco.org/fr/listesindicatives/5685/).

**Palais de la Rose.** Bâti en 1798, musée militaire : [Webmanagercenter](https://www.webmanagercenter.com/2026/03/19/563418/fete-de-lindependance-entree-gratuite-dans-les-musees-militaires-tunisiens-le-20-mars-2026/).

**Nabeul.** Harissa inscrite en 2022 : [Unesco](https://ich.unesco.org/en/RL/harissa-knowledge-skills-and-culinary-and-social-practices-01710).

**Kerkennah.** Pêche à la charfia inscrite en 2020 : [Unesco](https://ich.unesco.org/en/RL/01566).

**Aïn Draham.** Environ 800 mètres, chênes-lièges, neige certains hivers : [Le Petit Journal](https://lepetitjournal.com/tunis/a-voir-a-faire/escapades-les-neiges-de-kroumirie-programmer-cet-hiver-53465), [La Presse](https://www.lapresse.tn/2025/12/01/ain-draham-la-magie-de-la-premiere-chute-de-neige/).

**Table de Jugurtha.** 1 271 mètres, marches taillées dans la roche, refuge du roi selon la tradition : [Kapitalis](https://kapitalis.com/tunisie/2016/11/11/kef-la-table-de-jugurtha/), [Unesco, liste indicative](https://whc.unesco.org/en/tentativelists/6278/).

**Kesra.** Plus haut village du pays, environ 1 100 mètres, musée : [Le Petit Journal](https://lepetitjournal.com/tunis/a-voir-a-faire/kesra-le-plus-haut-village-de-tunisie-53412). La page écrit « l'un des plus hauts ».

**Takrouna.** À 6 km d'Enfidha : [Génération Voyage](https://generationvoyage.fr/beaux-villages-tunisie/).

**Ribat de Monastir.** Fondé en 796, décor de plusieurs films : [Routard](https://www.routard.com/fr/guide/afrique/tunisie/kairouan-et-le-sahel/monastir/le-ribat), [Patrimoine de Tunisie](https://patrimoinedetunisie.com.tn/en/monuments/ribat-of-monastir).

**Bouhedma.** Pseudo-savane d'acacias unique en Tunisie, antilopes et gazelles réintroduites : [ministère de l'Environnement](https://www.environnement.gov.tn/fileadmin/Bibliotheque/Projets_en_cours/Ecotourisme_en_Tunisie/Documentation_projet_ecotourisme/brochure_bouhedma.pdf), [BirdLife](https://datazone.birdlife.org/site/factsheet/bouhedma-iba-tunisia/text).

**Chebika.** Village quitté après les inondations de 1969, cascade : [Génération Voyage](https://generationvoyage.fr/attraction/oasis-chebika-tozeur/).

**Douz.** Festival du Sahara en fin d'année, « porte du Sahara » : [Kapitalis](https://kapitalis.com/tunisie/2025/12/29/douz-une-destination-saharienne-au-rayonnement-international/).

**Ksar Ouled Soltane.** Deux cours, trois à quatre étages de ghorfas : [allAfrica](https://fr.allafrica.com/stories/202504180170.html).

## Ce qui attend une relecture sur place

Les durées conseillées, le meilleur moment, la difficulté et l'accueil des enfants sont des appréciations. Elles demandent l'avis de quelqu'un qui connaît chaque lieu. Les jours de marché, l'état des routes et l'accès aux parcs aussi.

Pour Raoued, Boukornine, Bizerte, Tabarka, Sbeïtla, Gafsa, Tozeur, le chott el-Jérid, Matmata et Chenini, les textes ne donnent ni date précise ni chiffre exact. Ils n'ont pas été confrontés à une source.

## Les temps de route

Calculés avec OSRM sur les données OpenStreetMap, entre les 24 chefs-lieux et chaque lieu, puis entre lieux voisins. L'application ajoute trois minutes et arrondit à cinq. Ni la circulation, ni les contrôles, ni les pauses ne sont comptés, et la page d'un lieu le dit.

## Ajouter un lieu

1. Écrire ses textes dans les trois langues, avec trois choses à faire et un conseil.
2. Dessiner son image, 960 × 1200, puis lancer `python tools/images/build.py <dossier des rendus>`.
3. Ajouter ses temps de route dans `src/features/places/roads.ts`.
4. Lancer `node tools/backend/reference.mjs`, puis `npm test` : les tests refusent un lieu incomplet.
5. Ajouter ses sources ici.
