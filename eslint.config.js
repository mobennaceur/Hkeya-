const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

/** Propriétés physiques interdites : elles ne suivent pas le sens de lecture arabe. */
const PHYSICAL =
  'left|right|marginLeft|marginRight|paddingLeft|paddingRight|borderLeftWidth|borderRightWidth|borderLeftColor|borderRightColor|borderTopLeftRadius|borderTopRightRadius|borderBottomLeftRadius|borderBottomRightRadius';

module.exports = defineConfig([
  expo,
  prettier,
  {
    ignores: [
      'dist/*',
      'dist-serveur/*',
      'dist-demo/*',
      'dist-pages/*',
      'coverage/*',
      'node_modules/*',
      '.expo/*',
      'ios/*',
      'android/*',
      'supabase/functions/*',
    ],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      'no-restricted-syntax': [
        'error',
        {
          selector: `Property[key.name=/^(${PHYSICAL})$/]`,
          message: 'Utiliser start et end : la mise en page doit suivre le sens de lecture (RTL).',
        },
        {
          selector: 'Literal[value=/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
          message: 'Couleur en dur : passer par la palette ou le thème.',
        },
        {
          selector: 'Literal[value=/\\b(rgba?|hsla?)\\(/], TemplateElement[value.raw=/\\b(rgba?|hsla?)\\(/]',
          message: 'Couleur en dur : passer par la palette ou le thème.',
        },
        {
          selector:
            'Property[key.name=/([cC]olor|^fill|^stroke)$/] > Literal[value=/^(white|black|red|green|blue|orange|yellow|gr[ae]y|silver|navy|purple|pink|brown|beige|teal)$/i]',
          message: 'Couleur en dur : passer par la palette ou le thème.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput', 'Button', 'Alert'],
              message: 'Utiliser les composants du design system.',
            },
          ],
        },
      ],
    },
  },
  // Une police se déclare avec `require`, comme une image. La règle d'Expo connaît .ttf, pas encore .woff2.
  { files: ['src/design-system/fonts.web.ts'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  // La palette, et les couleurs de ciel mesurées sur chaque image.
  { files: ['src/design-system/palette.ts', 'src/content/pictures.ts'], rules: { 'no-restricted-syntax': 'off' } },
  {
    files: ['src/design-system/components/{Text,TextField,SearchField,Sign}.tsx'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Les écrans et les composants ne parlent jamais directement au backend.
    files: ['src/app/**/*.tsx', 'src/features/**/*.{ts,tsx}', 'src/design-system/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput', 'Button', 'Alert'],
              message: 'Utiliser les composants du design system.',
            },
            { name: '@supabase/supabase-js', message: 'Passer par src/services.' },
          ],
          patterns: [
            {
              group: ['@/services/demo', '@/services/demo/*', '@/services/supabase', '@/services/supabase/*'],
              message: 'Passer par les ports de src/services.',
            },
          ],
        },
      ],
    },
  },
  {
    // `keyboard.ts` demande à React Native quel champ est actif.
    files: [
      'src/design-system/components/{Text,TextField,SearchField,Sign}.tsx',
      'src/design-system/components/keyboard.ts',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
