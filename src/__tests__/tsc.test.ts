import { describe, expect, it, vi } from 'vitest';
import { tsc } from '../tools/tsc.js';
import { createLastCommand } from './lastCommand.js';

vi.mock('../exec/npm.js', () => ({
  npmExec: vi.fn(() => vi.fn()),
}));

const lastCommand = createLastCommand('tsc');

describe('tsc', () => {
  it('does not pass --noEmit in build mode', () => {
    tsc({ build: 'tsconfig.build.json' });

    const command = lastCommand();

    expect(command).not.toContain('--noEmit');
    expect(command).toEqual(['tsc', '-b', 'tsconfig.build.json']);
  });

  it('keeps -b first when --noEmit is forced in build mode', () => {
    tsc({ build: 'tsconfig.build.json', noEmit: true });

    expect(lastCommand()).toEqual([
      'tsc',
      '-b',
      'tsconfig.build.json',
      '--noEmit',
    ]);
  });
});
