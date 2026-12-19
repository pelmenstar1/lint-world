import { defineConfig } from 'oxfmt';

export default defineConfig({
  singleQuote: true,
  printWidth: 80,
  sortPackageJson: true,
  ignorePatterns: ['pnpm-lock.yaml'],
});
