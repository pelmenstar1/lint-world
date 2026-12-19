import { npmExec } from '../exec/npm.js';
import {
  normalizeMaybeArray,
  type MaybeArray,
} from '../internal/maybeArray.js';
import { listFlag, repeatedFlag, valueFlag } from '../internal/tool/flags.js';
import type { DefaultToolOptions } from '../internal/tool/types.js';
import { defineLintTool } from '../tool.js';

type CacheOption = boolean | { cacheLocation: string };

export type KnipIssueType =
  | 'files'
  | 'dependencies'
  | 'devDependencies'
  | 'optionalPeerDependencies'
  | 'unlisted'
  | 'binaries'
  | 'unresolved'
  | 'exports'
  | 'nsExports'
  | 'types'
  | 'nsTypes'
  | 'enumMembers'
  | 'namespaceMembers'
  | 'duplicates'
  | 'catalog'
  | 'catalogReferences'
  | 'cycles';

/**
 * Issue types that `knip --fix` is able to fix.
 */
export type KnipFixType =
  | 'dependencies'
  | 'exports'
  | 'types'
  | 'files'
  | 'catalog';

export interface KnipToolOptions extends DefaultToolOptions {
  config?: string;
  cache?: CacheOption;
  cycles?: boolean;
  production?: boolean;
  strict?: boolean;
  include?: MaybeArray<KnipIssueType>;
  exclude?: MaybeArray<KnipIssueType>;
  workspace?: MaybeArray<string>;
  maxIssues?: number;
  allowRemoveFiles?: boolean;
  fixType?: MaybeArray<KnipFixType>;
  formatAfterFix?: boolean;
}

function resolveCacheOption(cache: CacheOption | undefined) {
  if (cache === true) {
    return '--cache';
  } else if (typeof cache === 'object') {
    return ['--cache', valueFlag('--cache-location', cache.cacheLocation)];
  }

  return [];
}

function resolveFixTypes(options: KnipToolOptions | undefined) {
  if (options?.fixType === undefined) {
    return undefined;
  }

  const fixTypes = normalizeMaybeArray(options.fixType);

  // knip removes files only when the fix types are empty or include 'files'
  if (
    options.allowRemoveFiles &&
    fixTypes.length > 0 &&
    !fixTypes.includes('files')
  ) {
    return [...fixTypes, 'files'];
  }

  return fixTypes;
}

export function knip(options?: KnipToolOptions) {
  return defineLintTool({
    name: 'knip',
    cli: {
      knip: { default: options?.executeByDefault ?? true },
    },
    when: ({ knip }) => knip,
    execute: npmExec([
      'knip',
      valueFlag('--config', options?.config),
      repeatedFlag('--workspace', options?.workspace),
      options?.production && '--production',
      options?.strict && '--strict',
      options?.cycles && '--cycles',
      listFlag('--include', options?.include),
      listFlag('--exclude', options?.exclude),
      valueFlag('--max-issues', options?.maxIssues),
      ({ fix }) =>
        fix && [
          '--fix',
          listFlag('--fix-type', resolveFixTypes(options)),
          options?.allowRemoveFiles && '--allow-remove-files',
          options?.formatAfterFix && '--format',
        ],
      resolveCacheOption(options?.cache),
      options?.cliOptions,
    ]),
  });
}
