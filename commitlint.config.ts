import type { UserConfig } from '@commitlint/types';

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-empty-scope-parentheses': ({ header }) => [
          !/^\w+\(\)!?:/.test(header ?? ''),
          'omit the empty scope parentheses',
        ],
      },
    },
  ],
  rules: {
    'scope-empty': [2, 'always'],
    'no-empty-scope-parentheses': [2, 'always'],
  },
} satisfies UserConfig;
