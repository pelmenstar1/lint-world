import { describe, expect, it, vi } from 'vitest';
import { stylelint } from '../tools/stylelint.js';
import { createLastCommand } from './lastCommand.js';

vi.mock('../exec/npm.js', () => ({
  npmExec: vi.fn(() => vi.fn()),
}));

const lastCommand = createLastCommand('stylelint');

describe('stylelint', () => {
  it('lints css files by default and passes --fix in fix mode', () => {
    stylelint();

    expect(lastCommand()).toEqual(['stylelint', '**/*.css']);
    expect(lastCommand({ fix: true })).toEqual([
      'stylelint',
      '**/*.css',
      '--fix',
    ]);
  });

  it('passes config, warning and empty input options', () => {
    stylelint({
      config: '.stylelintrc.json',
      quiet: true,
      maxWarnings: 0,
      allowEmptyInput: true,
    });

    expect(lastCommand()).toEqual([
      'stylelint',
      '**/*.css',
      '--config=.stylelintrc.json',
      '--quiet',
      '--max-warnings=0',
      '--allow-empty-input',
    ]);
  });
});
