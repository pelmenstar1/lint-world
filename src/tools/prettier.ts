import { npmExec } from '../exec/npm.js';
import {
  resolveCacheOption,
  type CacheOption,
} from '../internal/tool/cache.js';
import { valueFlag } from '../internal/tool/flags.js';
import { resolveToolTarget, type ToolTarget } from '../internal/tool/target.js';
import { defineLintTool } from '../tool.js';
import type { DefaultToolOptions } from '../internal/tool/types.js';

export interface PrettierToolOptions extends DefaultToolOptions {
  target?: ToolTarget;
  cache?: CacheOption;
  config?: string;
  ignoreUnknown?: boolean;
}

export function prettier(options?: PrettierToolOptions) {
  return defineLintTool({
    name: 'prettier',
    cli: {
      prettier: { default: options?.executeByDefault ?? true },
    },
    when: ({ prettier }) => prettier,
    execute: npmExec([
      'prettier',
      resolveToolTarget(options?.target),
      ({ fix }) => (fix ? '--write' : '--check'),
      valueFlag('--config', options?.config),
      options?.ignoreUnknown && '--ignore-unknown',
      resolveCacheOption(options?.cache),
      options?.cliOptions,
    ]),
  });
}
