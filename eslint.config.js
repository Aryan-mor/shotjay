import pluginReactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import base from "./eslint.base.js";

const REACT_CODE = ["apps/desktop/src/renderer/**/*.{ts,tsx}", "packages/ui/**/*.{ts,tsx}"];

/**
 * One config for the whole monorepo: base rules everywhere, React hooks rules where React runs.
 *
 * @type {import("eslint").Linter.Config[]}
 */
export default [
  ...base,
  { ignores: ["**/.turbo/**", "**/dist/**", "**/out/**", "**/release/**", "**/coverage/**"] },
  {
    files: REACT_CODE,
    languageOptions: { globals: { ...globals.browser } },
    ...pluginReactHooks.configs.flat.recommended,
  },
];
