import { vi } from 'vitest';
import { resolveCommand } from '../command.js';
import { npmExec } from '../exec/npm.js';

type ToolArgs<Name extends string> = {
  fix: boolean;
  parallel: boolean;
} & Record<Name, boolean>;

/**
 * Creates a function that resolves the command the tool named `name` last handed to the mocked {@link npmExec}.
 *
 * The test file must mock `../exec/npm.js` itself, since `vi.mock` is hoisted per file.
 */
export function createLastCommand<Name extends string>(name: Name) {
  const args = { fix: false, parallel: false, [name]: true } as ToolArgs<Name>;

  return (overrides?: Partial<ToolArgs<Name>>): string[] => {
    const [command] = vi.mocked(npmExec<ToolArgs<Name>>).mock.lastCall ?? [];

    return resolveCommand(command, { ...args, ...overrides });
  };
}
