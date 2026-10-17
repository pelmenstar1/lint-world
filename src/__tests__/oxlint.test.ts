import { describe, expect, it, vi } from 'vitest';
import { oxlint } from '../tools/oxlint.js';
import { createLastCommand } from './lastCommand.js';

vi.mock('../exec/npm.js', () => ({
  npmExec: vi.fn(() => vi.fn()),
}));

const lastCommand = createLastCommand('oxlint');

describe('oxlint', () => {
  it('lints the current directory by default', () => {
    oxlint();

    expect(lastCommand()).toEqual(['oxlint', '.']);
  });

  it('passes --fix in fix mode', () => {
    oxlint();

    expect(lastCommand({ fix: true })).toEqual(['oxlint', '.', '--fix']);
  });

  it('passes targets and --type-aware', () => {
    oxlint({ target: ['src', 'test'], typeAware: true });

    expect(lastCommand()).toEqual(['oxlint', 'src', 'test', '--type-aware']);
  });

  it('passes config and warning options', () => {
    oxlint({
      config: 'oxlintrc.json',
      typeCheck: true,
      quiet: true,
      denyWarnings: true,
      maxWarnings: 0,
    });

    expect(lastCommand()).toEqual([
      'oxlint',
      '.',
      '--config=oxlintrc.json',
      '--type-aware',
      '--type-check',
      '--quiet',
      '--deny-warnings',
      '--max-warnings=0',
    ]);
  });

  it('passes --type-aware once when both type options are set', () => {
    oxlint({ typeAware: true, typeCheck: true });

    expect(lastCommand()).toEqual([
      'oxlint',
      '.',
      '--type-aware',
      '--type-check',
    ]);
  });

  it('applies the fix level only in fix mode', () => {
    oxlint({ fixLevel: 'dangerously' });

    expect(lastCommand()).toEqual(['oxlint', '.']);
    expect(lastCommand({ fix: true })).toEqual([
      'oxlint',
      '.',
      '--fix',
      '--fix-dangerously',
    ]);
  });
});
