import { oxlint, oxfmt, defineConfig, tsc, knip } from './src';

export default defineConfig({
  tools: [oxlint(), oxfmt(), tsc(), knip()],
});
