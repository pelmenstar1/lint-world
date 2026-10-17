import { npmExec } from '../exec/npm.js';
import {
  resolveCacheOption,
  type CacheOption,
} from '../internal/tool/cache.js';
import { valueFlag } from '../internal/tool/flags.js';
import { resolveToolTarget, type ToolTarget } from '../internal/tool/target.js';
import { defineLintTool } from '../tool.js';
import type { DefaultToolOptions } from '../internal/tool/types.js';

const DEFAULT_TARGET = '**/*.css';

export interface StylelintToolOptions extends DefaultToolOptions {
  target?: ToolTarget;
  cache?: CacheOption;
  config?: string;
  quiet?: boolean;
  maxWarnings?: number;
  allowEmptyInput?: boolean;
}

export function stylelint(options?: StylelintToolOptions) {
  return defineLintTool({
    name: 'stylelint',
    cli: {
      stylelint: { default: options?.executeByDefault ?? true },
    },
    when: ({ stylelint }) => stylelint,
    execute: npmExec([
      'stylelint',
      options?.target === undefined
        ? DEFAULT_TARGET
        : resolveToolTarget(options.target),
      ({ fix }) => fix && '--fix',
      valueFlag('--config', options?.config),
      options?.quiet && '--quiet',
      valueFlag('--max-warnings', options?.maxWarnings),
      options?.allowEmptyInput && '--allow-empty-input',
      resolveCacheOption(options?.cache),
      options?.cliOptions,
    ]),
  });
}
