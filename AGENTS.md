# Règles du projet

Application mobile Expo (SDK 58) et React Native. Lire `docs/02-architecture.md` avant de modifier la structure.

- Les écrans passent par `src/services/ports.ts`. Jamais d'import de Supabase ou d'un adaptateur dans `src/app` ou `src/features`.
- Aucun texte dans un composant : `src/i18n/messages`, dans les trois langues.
- Aucune couleur en dur : `useColors()` ou `makeStyles()`.
- `start` et `end`, jamais gauche et droite.
- Un changement de règle métier se fait dans la base **et** dans l'adaptateur de démonstration, avec un cas dans `tests/backend/contract.ts`.
- Thème, région ou langue ajoutés dans `src/lib/domain.ts` : mettre à jour les traductions, puis `node tools/backend/reference.mjs`.
- Une donnée simulée se signale à l'écran, là où on la rencontre (`isDemo`).
- Une heure ou une date se lit avec `useClock` dans un écran : le compilateur React garderait sinon la première valeur.
- Une mutation qui fait disparaître son écran confirme et sort dans `onSuccess` du hook, avant de remettre les listes à jour.
- Une seule feuille par menu (`useSheetSteps`) : iOS n'en ouvre pas une seconde pendant que la première se ferme.
- `ios/` et `android/` sont générés. Le natif se règle dans `app.json`.
- Versions des modules Expo : `npx expo install <paquet>`.
- Documentation Expo à jour : https://docs.expo.dev/llms.txt. Les API changent à chaque SDK.
- Avant de conclure : `npm run check`, puis `npm run test:web` si l'interface a bougé, et `npm run test:webkit` si le son a bougé.
