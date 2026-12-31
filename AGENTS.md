# Règles du projet

Application mobile Expo (SDK 58) et React Native. Lire `docs/02-architecture.md` avant de modifier la structure.

- Les écrans passent par `src/services/ports.ts`. Jamais d'import de Supabase ou d'un adaptateur dans `src/app` ou `src/features`.
- Aucun texte dans un composant : `src/i18n/messages`, dans les trois langues. Les textes des lieux : `src/content/places.ts`.
- Aucune couleur en dur : `useColors()` ou `makeStyles()`.
- `start` et `end`, jamais gauche et droite.
- Un changement de règle métier se fait dans la base **et** dans `src/services/local`, avec un cas dans `tests/backend/contract.ts`.
- Un lieu ajouté : textes, coordonnées, image, puis `node tools/backend/reference.mjs` et une source dans `docs/10-lieux.md`. Ses temps de route s'ajoutent dans `src/features/places/roads.ts`.
- Une donnée simulée se signale à l'écran, là où on la rencontre.
- Une heure ou une date se lit avec `useClock` dans un écran : le compilateur React garderait sinon la première valeur.
- Une écriture montre son résultat avant la réponse et sait revenir en arrière (`services/optimistic.ts`). Une réponse en retard n'efface jamais un geste.
- Une feuille se ferme avant qu'une autre s'ouvre : iOS n'en présente pas deux.
- `ios/` et `android/` sont générés. Le natif se règle dans `app.json`.
- Versions des modules Expo : `npx expo install <paquet>`.
- Documentation Expo à jour : https://docs.expo.dev/llms.txt. Les API changent à chaque SDK.
- Avant de conclure : `npm run check`, puis `npm run export:web && npm run test:web` si l'interface a bougé.
