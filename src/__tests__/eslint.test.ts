import { describe, expect, it, vi } from 'vitest';
import { eslint } from '../tools/eslint.js';
import { createLastCommand } from './lastCommand.js';

vi.mock('../exec/npm.js', () => ({
  npmExec: vi.fn(() => vi.fn()),
}));

const lastCommand = createLastCommand('eslint');

describe('eslint', () => {
  it('lints the current directory by default', () => {
    eslint();

    expect(lastCommand()).toEqual(['eslint', '.']);
  });

  it('passes config, warning and concurrency options', () => {
    eslint({
      config: 'eslint.config.mjs',
      quiet: true,
      maxWarnings: 0,
      concurrency: 'auto',
    });

    expect(lastCommand()).toEqual([
      'eslint',
      '.',
      '--config=eslint.config.mjs',
      '--quiet',
      '--max-warnings=0',
      '--concurrency=auto',
    ]);
  });

  it('applies the fix type only in fix mode', () => {
    eslint({ fixType: ['problem', 'suggestion'] });

    expect(lastCommand()).toEqual(['eslint', '.']);
    expect(lastCommand({ fix: true })).toEqual([
      'eslint',
      '.',
      '--fix',
      '--fix-type=problem,suggestion',
    ]);
  });

  it('skips an empty fix type list', () => {
    eslint({ fixType: [] });

    expect(lastCommand({ fix: true })).toEqual(['eslint', '.', '--fix']);
  });
});
