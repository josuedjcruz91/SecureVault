import js from '@eslint/js'
import globals from 'globals'
import react from '@eslint-react/eslint-plugin'

export default [
  { ignores: ['dist/'] },
  js.configs.recommended,
  react.configs.jsx,
  { files: ['api/**/*.js', 'tests/**/*.js'], languageOptions: { globals: globals.node } },
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
]
