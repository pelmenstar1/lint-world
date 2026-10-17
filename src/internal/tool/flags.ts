import { normalizeMaybeArray, type MaybeArray } from '../maybeArray.js';

/**
 * Resolves `<flag>=<value>`, or nothing when the value is not set.
 */
export function valueFlag(
  flag: string,
  value: string | number | undefined,
): string | false {
  return value !== undefined && value !== '' && `${flag}=${value}`;
}

/**
 * Resolves `<flag>=<a>,<b>,...`, or nothing when there are no values.
 */
export function listFlag(
  flag: string,
  values: MaybeArray<string> | undefined,
): string | false {
  return (
    values !== undefined &&
    valueFlag(flag, normalizeMaybeArray(values).join(','))
  );
}

/**
 * Resolves `<flag>=<value>` once for every value.
 */
export function repeatedFlag(
  flag: string,
  values: MaybeArray<string> | undefined,
): string[] {
  if (values !== undefined) {
    return normalizeMaybeArray(values).map((value) => `${flag}=${value}`);
  }

  return [];
}
