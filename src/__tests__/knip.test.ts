import { describe, expect, it, vi } from 'vitest';
import { knip } from '../tools/knip.js';
import { createLastCommand } from './lastCommand.js';

vi.mock('../exec/npm.js', () => ({
  npmExec: vi.fn(() => vi.fn()),
}));

const lastCommand = createLastCommand('knip');

describe('knip', () => {
  it('runs plain knip by default', () => {
    knip();

    expect(lastCommand()).toEqual(['knip']);
  });

  it('passes mode, scope and output options', () => {
    knip({
      config: 'knip.json',
      workspace: 'packages/*',
      production: true,
      strict: true,
      include: ['files', 'exports'],
      exclude: 'types',
      maxIssues: 0,
    });

    expect(lastCommand()).toEqual([
      'knip',
      '--config=knip.json',
      '--workspace=packages/*',
      '--production',
      '--strict',
      '--include=files,exports',
      '--exclude=types',
      '--max-issues=0',
    ]);
  });

  it('repeats --workspace for every filter', () => {
    knip({ workspace: ['@myorg/*', '!@myorg/legacy'] });

    expect(lastCommand()).toEqual([
      'knip',
      '--workspace=@myorg/*',
      '--workspace=!@myorg/legacy',
    ]);
  });

  it('skips empty issue type lists', () => {
    knip({ include: [], exclude: [], fixType: [] });

    expect(lastCommand()).toEqual(['knip']);
    expect(lastCommand({ fix: true })).toEqual(['knip', '--fix']);
  });

  it('adds files to the fix types when files may be removed', () => {
    knip({ fixType: 'exports', allowRemoveFiles: true });

    expect(lastCommand({ fix: true })).toEqual([
      'knip',
      '--fix',
      '--fix-type=exports,files',
      '--allow-remove-files',
    ]);
  });

  it('applies fix options only in fix mode', () => {
    knip({
      fixType: ['dependencies', 'exports'],
      formatAfterFix: true,
    });

    expect(lastCommand()).toEqual(['knip']);
    expect(lastCommand({ fix: true })).toEqual([
      'knip',
      '--fix',
      '--fix-type=dependencies,exports',
      '--format',
    ]);
  });
});
