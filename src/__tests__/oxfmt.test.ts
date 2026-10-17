import { describe, expect, it, vi } from 'vitest';
import { oxfmt } from '../tools/oxfmt.js';
import { createLastCommand } from './lastCommand.js';

vi.mock('../exec/npm.js', () => ({
  npmExec: vi.fn(() => vi.fn()),
}));

const lastCommand = createLastCommand('oxfmt');

describe('oxfmt', () => {
  it('passes --check by default', () => {
    oxfmt();

    expect(lastCommand()).toEqual(['oxfmt', '.', '--check']);
  });

  it('passes no mode flag in fix mode', () => {
    oxfmt();

    expect(lastCommand({ fix: true })).toEqual(['oxfmt', '.']);
  });

  it('passes config', () => {
    oxfmt({ config: '.oxfmtrc.json' });

    expect(lastCommand()).toEqual([
      'oxfmt',
      '.',
      '--config=.oxfmtrc.json',
      '--check',
    ]);
  });
});
