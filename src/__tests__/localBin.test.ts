import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findLocalBin, getAncestorDirs } from '../internal/localBin.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'lint-world-local-bin-'));
});

afterEach(async () => {
  await fsp.rm(tmpDir, { recursive: true, force: true });
});

async function writeFile(relativePath: string, content: string) {
  const file = path.join(tmpDir, relativePath);

  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, content);

  return file;
}

async function writeJson(relativePath: string, value: unknown) {
  return writeFile(relativePath, JSON.stringify(value));
}

/**
 * Installs a package with the given `bin` field in `<dir>/node_modules`.
 */
async function installPackage(
  dir: string,
  name: string,
  bin: string | Record<string, string>,
) {
  const packageDir = path.join(dir, 'node_modules', name);

  const files = typeof bin === 'string' ? [bin] : Object.values(bin);

  await Promise.all([
    writeJson(path.join(packageDir, 'package.json'), { name, bin }),
    ...files.map((file) =>
      writeFile(
        path.join(packageDir, file),
        '#!/usr/bin/env node\nconsole.log(1);\n',
      ),
    ),
  ]);

  return path.join(tmpDir, packageDir);
}

describe('getAncestorDirs', () => {
  it('lists the directory and its ancestors, nearest first', () => {
    const root = path.parse(tmpDir).root;
    const dir = path.join(root, 'a', 'b');

    expect(getAncestorDirs(dir)).toEqual([dir, path.join(root, 'a'), root]);
  });
});

describe('findLocalBin', () => {
  it('finds a bin declared in a dependency', async () => {
    await writeJson('package.json', { devDependencies: { typescript: '*' } });
    const packageDir = await installPackage('.', 'typescript', {
      tsc: 'bin/tsc',
      tsserver: 'bin/tsserver',
    });

    await expect(findLocalBin('tsc', tmpDir)).resolves.toEqual({
      file: path.join(packageDir, 'bin', 'tsc'),
      isNodeScript: true,
    });
  });

  it('names a single bin after the package, without its scope', async () => {
    await writeJson('package.json', {
      dependencies: { '@scope/tool': '*' },
    });
    const packageDir = await installPackage('.', '@scope/tool', 'cli.js');

    await expect(findLocalBin('tool', tmpDir)).resolves.toEqual({
      file: path.join(packageDir, 'cli.js'),
      isNodeScript: true,
    });
    await expect(findLocalBin('@scope/tool', tmpDir)).resolves.toBeUndefined();
  });

  it('finds a dependency hoisted to a parent node_modules', async () => {
    await writeJson('app/package.json', {
      devDependencies: { tool: '*' },
    });
    const packageDir = await installPackage('.', 'tool', { tool: 'cli.js' });

    await expect(
      findLocalBin('tool', path.join(tmpDir, 'app')),
    ).resolves.toMatchObject({ file: path.join(packageDir, 'cli.js') });
  });

  it('finds a tool installed at the root of a monorepo', async () => {
    await writeJson('package.json', { devDependencies: { tool: '*' } });
    await writeJson('packages/app/package.json', {
      dependencies: { other: '*' },
    });
    const packageDir = await installPackage('.', 'tool', { tool: 'cli.js' });

    await expect(
      findLocalBin('tool', path.join(tmpDir, 'packages', 'app', 'src')),
    ).resolves.toMatchObject({ file: path.join(packageDir, 'cli.js') });
  });

  it('prefers the nearest package that declares the bin', async () => {
    await writeJson('package.json', { devDependencies: { root: '*' } });
    await writeJson('app/package.json', { devDependencies: { nested: '*' } });
    await installPackage('.', 'root', { tool: 'root.js' });
    const nestedDir = await installPackage('app', 'nested', {
      tool: 'nested.js',
    });

    await expect(
      findLocalBin('tool', path.join(tmpDir, 'app')),
    ).resolves.toMatchObject({ file: path.join(nestedDir, 'nested.js') });
  });

  it('ignores installed packages that are not dependencies', async () => {
    await writeJson('package.json', { devDependencies: {} });
    await installPackage('.', 'transitive', { tool: 'cli.js' });

    await expect(findLocalBin('tool', tmpDir)).resolves.toBeUndefined();
  });

  it('ignores dependencies that are not installed', async () => {
    await writeJson('package.json', { devDependencies: { missing: '*' } });

    await expect(findLocalBin('missing', tmpDir)).resolves.toBeUndefined();
  });

  it('detects bins that are not Node.js scripts', async () => {
    await writeJson('package.json', { devDependencies: { native: '*' } });
    const packageDir = path.join(tmpDir, 'node_modules', 'native');
    await writeJson('node_modules/native/package.json', {
      name: 'native',
      bin: { native: 'bin/native' },
    });
    await writeFile('node_modules/native/bin/native', '\x7fELF\x02\x01');

    await expect(findLocalBin('native', tmpDir)).resolves.toEqual({
      file: path.join(packageDir, 'bin', 'native'),
      isNodeScript: false,
    });
  });

  describe('malformed package.json', () => {
    it.each([
      ['invalid JSON', '{ "devDependencies": '],
      ['null', 'null'],
      ['an array', '[]'],
      ['a string', '"tool"'],
    ])('skips a project package.json that is %s', async (_, content) => {
      await writeJson('package.json', { devDependencies: { tool: '*' } });
      await writeFile('app/package.json', content);
      const packageDir = await installPackage('.', 'tool', {
        tool: 'cli.js',
      });

      await expect(
        findLocalBin('tool', path.join(tmpDir, 'app')),
      ).resolves.toMatchObject({ file: path.join(packageDir, 'cli.js') });
    });

    it('skips a dependency whose package.json is not an object', async () => {
      await writeJson('package.json', {
        devDependencies: { broken: '*', tool: '*' },
      });
      await writeFile('node_modules/broken/package.json', 'null');
      const packageDir = await installPackage('.', 'tool', { tool: 'cli.js' });

      await expect(findLocalBin('tool', tmpDir)).resolves.toMatchObject({
        file: path.join(packageDir, 'cli.js'),
      });
    });

    it('ignores dependency fields that are not objects', async () => {
      await writeJson('package.json', {
        dependencies: ['tool'],
        devDependencies: 'tool',
        optionalDependencies: null,
      });
      await installPackage('.', 'tool', { tool: 'cli.js' });
      // an array's keys are its indexes, so `dependencies` would name a package `0`
      await installPackage('.', '0', { tool: 'cli.js' });

      await expect(findLocalBin('tool', tmpDir)).resolves.toBeUndefined();
    });

    it('ignores dependency names that lead out of node_modules', async () => {
      // `node_modules/../outside` is `outside`, and `node_modules/..` is the project itself: both have a `tool` bin
      await writeJson('package.json', {
        name: 'project',
        bin: { tool: 'outside/cli.js' },
        devDependencies: { '../outside': '*', '..': '*' },
      });
      await writeJson('outside/package.json', {
        name: 'outside',
        bin: { tool: 'cli.js' },
      });
      await writeFile('outside/cli.js', '#!/usr/bin/env node\n');

      await expect(findLocalBin('tool', tmpDir)).resolves.toBeUndefined();
    });

    it('ignores bin entries that are not strings', async () => {
      await writeJson('package.json', { devDependencies: { tool: '*' } });
      await writeJson('node_modules/tool/package.json', {
        name: 'tool',
        bin: { tool: ['cli.js'], other: 1 },
      });

      await expect(findLocalBin('tool', tmpDir)).resolves.toBeUndefined();
      await expect(findLocalBin('other', tmpDir)).resolves.toBeUndefined();
    });

    it('ignores a single bin when the package has no string name', async () => {
      await writeJson('package.json', { devDependencies: { tool: '*' } });
      await writeJson('node_modules/tool/package.json', {
        name: 42,
        bin: 'cli.js',
      });

      await expect(findLocalBin('42', tmpDir)).resolves.toBeUndefined();
    });

    it('does not match bin names inherited from Object.prototype', async () => {
      await writeJson('package.json', { devDependencies: { tool: '*' } });
      await installPackage('.', 'tool', { tool: 'cli.js' });

      await expect(
        findLocalBin('constructor', tmpDir),
      ).resolves.toBeUndefined();
      await expect(findLocalBin('toString', tmpDir)).resolves.toBeUndefined();
    });

    it.each([
      ['a parent directory', '../outside.js'],
      ['an absolute path', path.join(os.tmpdir(), 'outside.js')],
      ['the package directory itself', '.'],
    ])('ignores a bin entry that points to %s', async (_, entry) => {
      await writeJson('package.json', { devDependencies: { tool: '*' } });
      await writeJson('node_modules/tool/package.json', {
        name: 'tool',
        bin: { tool: entry },
      });

      await expect(findLocalBin('tool', tmpDir)).resolves.toBeUndefined();
    });

    it('allows a bin file whose name starts with two dots', async () => {
      await writeJson('package.json', { devDependencies: { tool: '*' } });
      const packageDir = await installPackage('.', 'tool', {
        tool: '..bin/cli.js',
      });

      await expect(findLocalBin('tool', tmpDir)).resolves.toMatchObject({
        file: path.join(packageDir, '..bin', 'cli.js'),
      });
    });
  });
});
