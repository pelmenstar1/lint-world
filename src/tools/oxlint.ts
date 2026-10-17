import { npmExec } from '../exec/npm.js';
import { valueFlag } from '../internal/tool/flags.js';
import { resolveToolTarget, type ToolTarget } from '../internal/tool/target.js';
import { defineLintTool } from '../tool.js';
import type { DefaultToolOptions } from '../internal/tool/types.js';

export type OxlintFixLevel = 'safe' | 'suggestions' | 'dangerously';

export interface OxlintToolOptions extends DefaultToolOptions {
  target?: ToolTarget;
  config?: string;
  typeAware?: boolean;
  typeCheck?: boolean;
  quiet?: boolean;
  denyWarnings?: boolean;
  maxWarnings?: number;
  fixLevel?: OxlintFixLevel;
}

function resolveFixLevel(level: OxlintFixLevel | undefined) {
  switch (level) {
    case 'suggestions':
      return ['--fix', '--fix-suggestions'];
    case 'dangerously':
      return ['--fix', '--fix-dangerously'];
    default:
      return '--fix';
  }
}

export function oxlint(options?: OxlintToolOptions) {
  return defineLintTool({
    name: 'oxlint',
    cli: {
      oxlint: { default: options?.executeByDefault ?? true },
    },
    when: ({ oxlint }) => oxlint,
    execute: npmExec([
      'oxlint',
      resolveToolTarget(options?.target),
      valueFlag('--config', options?.config),
      ({ fix }) => fix && resolveFixLevel(options?.fixLevel),
      // type checking runs on the type-aware backend, so it implies --type-aware
      (options?.typeAware || options?.typeCheck) && '--type-aware',
      options?.typeCheck && '--type-check',
      options?.quiet && '--quiet',
      options?.denyWarnings && '--deny-warnings',
      valueFlag('--max-warnings', options?.maxWarnings),
      options?.cliOptions,
    ]),
  });
}
