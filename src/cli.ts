#!/usr/bin/env node
import { loadConfig, type LintWorldConfig } from './config.js';
import chalk from 'chalk';
import type { BaseLintTool, CliArgumentMap } from './tool.js';
import { parseArgs } from 'node:util';
import { LintWorldError } from './internal/error.js';

type CliArgs = {
  fix: boolean;
  parallel: boolean;
  'dry-run': boolean;
  [key: string]: boolean;
};

type ExecutionStrategy = <Args>(
  tools: readonly BaseLintTool<Args>[],
  args: Args,
) => Promise<boolean>;

interface ParseArgsOptionConfig {
  type: 'string' | 'boolean';
  default?: string | boolean | string[] | boolean[] | undefined;
}

type ParseArgsOptionsConfig = Record<string, ParseArgsOptionConfig>;

/**
 * Arguments owned by lint-world itself. A tool cannot redefine them.
 */
const RESERVED_ARGUMENTS: ParseArgsOptionsConfig = {
  fix: { type: 'boolean', default: false },
  parallel: { type: 'boolean', default: true },
  'dry-run': { type: 'boolean', default: false },
};

function printStatus(
  action: string,
  toolName: string,
  format: (value: string) => string,
) {
  console.log(format(`> ${chalk.bold(toolName)} ${action}`));
}

async function runTool<Args>(
  tool: BaseLintTool<Args>,
  args: Args,
): Promise<boolean> {
  const { name, execute } = tool;

  try {
    printStatus('running', name, chalk.gray);
    await execute(args);
    printStatus('successful', name, chalk.green);

    return true;
  } catch (error) {
    printStatus('failed', name, chalk.red);
    console.log(error instanceof Error ? error.message : String(error));

    return false;
  }
}

function shouldRunTool<Args>(tool: BaseLintTool<Args>, args: Args): boolean {
  return tool.when?.(args) ?? true;
}

const sequentialExecution: ExecutionStrategy = async (tools, args) => {
  let allSuccess = true;

  for (const tool of tools) {
    if (shouldRunTool(tool, args)) {
      // oxlint-disable-next-line no-await-in-loop
      const success = await runTool(tool, args);

      allSuccess = allSuccess && success;
    }
  }

  return allSuccess;
};

const parallelExecution: ExecutionStrategy = async (tools, args) => {
  const results = await Promise.all(
    tools.map(async (tool) => {
      if (shouldRunTool(tool, args)) {
        return runTool(tool, args);
      }

      return true;
    }),
  );

  return results.every((result) => result);
};

function getArgOptions(config: LintWorldConfig): ParseArgsOptionsConfig {
  const cli = Object.assign(
    {},
    ...config.tools.map((tool) => tool.cli),
  ) as CliArgumentMap<string>;

  const options: ParseArgsOptionsConfig = { ...RESERVED_ARGUMENTS };

  for (const key in cli) {
    const descriptor = cli[key];

    if (!descriptor) {
      continue;
    }

    if (Object.hasOwn(RESERVED_ARGUMENTS, key)) {
      console.warn(
        chalk.yellow(
          `Ignoring the tool-defined '${key}' argument: it is reserved by lint-world.`,
        ),
      );

      continue;
    }

    options[key] = { type: 'boolean', default: descriptor.default };
  }

  return options;
}

function parseCliArgs(config: LintWorldConfig): CliArgs {
  try {
    const { values } = parseArgs({
      args: process.argv.slice(2),
      options: getArgOptions(config),
      allowNegative: true,
    });

    return values as CliArgs;
  } catch (error) {
    // unknown flags and stray positionals are user errors, not crashes
    if (
      error instanceof TypeError &&
      'code' in error &&
      typeof error.code === 'string' &&
      error.code.startsWith('ERR_PARSE_ARGS_')
    ) {
      throw new LintWorldError(error.message);
    }

    throw error;
  }
}

async function runTools(config: LintWorldConfig, args: CliArgs) {
  const runInParallel = args.parallel && !args.fix;
  const strategy = runInParallel ? parallelExecution : sequentialExecution;

  const success = await strategy(config.tools, args);

  if (!success) {
    process.exit(1);
  }
}

function dryRunTools(config: LintWorldConfig, args: CliArgs) {
  const rows: { name: string; description: string }[] = [];
  let maxNameLength = 0;

  for (const tool of config.tools) {
    if (shouldRunTool(tool, args)) {
      const { name, execute } = tool;
      const description = execute.describe?.(args);

      if (description !== undefined) {
        rows.push({ name, description });

        maxNameLength = Math.max(maxNameLength, name.length);
      }
    }
  }

  console.log(
    rows
      .map(
        ({ name, description }) =>
          `${chalk.bold(name.padEnd(maxNameLength))} │ ${description}`,
      )
      .join('\n'),
  );
}

async function main() {
  const config = await loadConfig();
  const args = parseCliArgs(config);

  if (args['dry-run']) {
    dryRunTools(config, args);
  } else {
    await runTools(config, args);
  }
}

main().catch((error: unknown) => {
  if (error instanceof LintWorldError) {
    console.error(chalk.red(error.message));
  } else {
    console.error(error);
  }

  process.exit(1);
});
