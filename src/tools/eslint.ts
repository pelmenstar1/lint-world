import { npmExec } from '../exec/npm.js';
import {
  resolveCacheOption,
  type CacheOption,
} from '../internal/tool/cache.js';
import { listFlag, valueFlag } from '../internal/tool/flags.js';
import type { MaybeArray } from '../internal/maybeArray.js';
import { resolveToolTarget, type ToolTarget } from '../internal/tool/target.js';
import { defineLintTool } from '../tool.js';
import type { DefaultToolOptions } from '../internal/tool/types.js';

export type EslintFixType = 'problem' | 'suggestion' | 'layout' | 'directive';

export interface EslintToolOptions extends DefaultToolOptions {
  target?: ToolTarget;
  cache?: CacheOption;
  config?: string;
  quiet?: boolean;
  maxWarnings?: number;
  fixType?: MaybeArray<EslintFixType>;
  concurrency?: number | 'auto' | 'off';
}

export function eslint(options?: EslintToolOptions) {
  return defineLintTool({
    name: 'eslint',
    cli: {
      eslint: { default: options?.executeByDefault ?? true },
    },
    when: ({ eslint }) => eslint,
    execute: npmExec([
      'eslint',
      resolveToolTarget(options?.target),
      ({ fix }) => fix && ['--fix', listFlag('--fix-type', options?.fixType)],
      valueFlag('--config', options?.config),
      options?.quiet && '--quiet',
      valueFlag('--max-warnings', options?.maxWarnings),
      valueFlag('--concurrency', options?.concurrency),
      resolveCacheOption(options?.cache),
      options?.cliOptions,
    ]),
  });
}
