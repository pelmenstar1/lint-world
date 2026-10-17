import { describe, expect, it, vi } from 'vitest';
import { prettier } from '../tools/prettier.js';
import { createLastCommand } from './lastCommand.js';

vi.mock('../exec/npm.js', () => ({
  npmExec: vi.fn(() => vi.fn()),
}));

const lastCommand = createLastCommand('prettier');

describe('prettier', () => {
  it('passes --check by default and --write in fix mode', () => {
    prettier();

    expect(lastCommand()).toEqual(['prettier', '.', '--check']);
    expect(lastCommand({ fix: true })).toEqual(['prettier', '.', '--write']);
  });

  it('passes config and --ignore-unknown', () => {
    prettier({ config: '.prettierrc.json', ignoreUnknown: true, cache: true });

    expect(lastCommand()).toEqual([
      'prettier',
      '.',
      '--check',
      '--config=.prettierrc.json',
      '--ignore-unknown',
      '--cache',
    ]);
  });
});
