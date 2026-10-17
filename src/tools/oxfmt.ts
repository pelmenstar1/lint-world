import { npmExec } from '../exec/npm.js';
import { valueFlag } from '../internal/tool/flags.js';
import { resolveToolTarget, type ToolTarget } from '../internal/tool/target.js';
import { defineLintTool } from '../tool.js';
import type { DefaultToolOptions } from '../internal/tool/types.js';

export interface OxfmtToolOptions extends DefaultToolOptions {
  target?: ToolTarget;
  config?: string;
}

export function oxfmt(options?: OxfmtToolOptions) {
  return defineLintTool({
    name: 'oxfmt',
    cli: {
      oxfmt: { default: options?.executeByDefault ?? true },
    },
    when: ({ oxfmt }) => oxfmt,
    execute: npmExec([
      'oxfmt',
      resolveToolTarget(options?.target),
      valueFlag('--config', options?.config),
      // oxfmt writes files by default, so fix mode needs no flag
      ({ fix }) => !fix && '--check',
      options?.cliOptions,
    ]),
  });
}
