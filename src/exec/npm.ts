import { spawn } from 'node:child_process';
import path from 'node:path';
import { resolveCommand, type UnresolvedCommand } from '../command.js';
import { findLocalBin, getAncestorDirs } from '../internal/localBin.js';
import type { LintToolExecution } from '../tool.js';

/**
 * Returns an environment whose PATH starts with every `node_modules/.bin` at or above `cwd`, then the directory of the
 * current Node.js executable, so the tool can in turn find other locally installed tools.
 */
function getLocalEnv(cwd: string): NodeJS.ProcessEnv {
  // on Windows the variable is usually spelled `Path`
  const pathKey =
    Object.keys(process.env).find((key) => key.toUpperCase() === 'PATH') ??
    'PATH';

  const localDirs = [
    ...getAncestorDirs(cwd).map((dir) =>
      path.join(dir, 'node_modules', '.bin'),
    ),
    path.dirname(process.execPath),
  ];

  return {
    ...process.env,
    [pathKey]: [...localDirs, process.env[pathKey]]
      .filter(Boolean)
      .join(path.delimiter),
  };
}

function formatFailure(
  commandLine: string,
  reason: string,
  stderr: string,
  stdout: string,
): string {
  return [`Command ${reason}: ${commandLine}`, stderr, stdout]
    .filter((part) => part.length > 0)
    .join('\n\n');
}

function run(
  file: string,
  args: readonly string[],
  commandLine: string,
  cwd: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      cwd,
      env: getLocalEnv(cwd),
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    // the output is shown only when the tool fails, so that parallel tools don't interleave theirs
    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });

    child.on('error', (error) => {
      if ('code' in error && error.code === 'ENOENT') {
        reject(
          new Error(
            `Command failed: ${commandLine}\n\n'${file}' was not found. Is it installed?`,
          ),
        );
      } else {
        reject(error);
      }
    });

    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve();

        return;
      }

      const reason =
        signal === null
          ? `failed with exit code ${code}`
          : `was killed with ${signal}`;

      reject(
        new Error(
          formatFailure(
            commandLine,
            reason,
            stderr.trimEnd(),
            stdout.trimEnd(),
          ),
        ),
      );
    });
  });
}

/**
 * Creates an {@link LintToolExecution | execution function} for a tool that is executed via `npm`.
 *
 * The executable is looked up among the bins of the project's dependencies; if no dependency provides it, it is run
 * as given, from the PATH.
 */
export function npmExec<Args>(
  command: UnresolvedCommand<Args>,
): LintToolExecution<Args> {
  const result: LintToolExecution<Args> = async (args) => {
    const resolvedCommand = resolveCommand(command, args);
    const [executable, ...commandArgs] = resolvedCommand;
    if (!executable) {
      throw new Error('No executable found in command');
    }

    const cwd = process.cwd();
    const commandLine = resolvedCommand.join(' ');
    const bin = await findLocalBin(executable, cwd);

    if (bin === undefined) {
      await run(executable, commandArgs, commandLine, cwd);
    } else if (bin.isNodeScript) {
      // run the script with Node.js directly: on Windows, spawn can't run the .cmd shims in node_modules/.bin
      await run(process.execPath, [bin.file, ...commandArgs], commandLine, cwd);
    } else {
      await run(bin.file, commandArgs, commandLine, cwd);
    }
  };

  result.describe = (args) => resolveCommand(command, args).join(' ');

  return result;
}
