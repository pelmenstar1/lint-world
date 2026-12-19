import fsp from 'node:fs/promises';
import path from 'node:path';

type PackageJson = Record<string, unknown>;

const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
];

/**
 * Matches a package name, optionally scoped. It rules out names such as `..` that would lead out of `node_modules`.
 */
const PACKAGE_NAME_PATTERN = /^(?:@[\w~-][\w.~-]*\/)?[\w~-][\w.~-]*$/;

/**
 * Describes how to run a bin found in a local package.
 */
export interface LocalBin {
  /**
   * Absolute path to the bin file.
   */
  file: string;

  /**
   * Whether the file is a Node.js script, to be run with the current Node.js executable.
   */
  isNodeScript: boolean;
}

const NODE_SCRIPT_EXTENSIONS = new Set(['.js', '.cjs', '.mjs']);

function isMissingFileError(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    (error.code === 'ENOENT' || error.code === 'ENOTDIR')
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads `<dir>/package.json`. A missing, malformed or non-object file counts as no package: such a file in an unrelated
 * directory above the project must not break the lookup.
 */
async function readPackageJson(dir: string): Promise<PackageJson | undefined> {
  let content: string;

  try {
    content = await fsp.readFile(path.join(dir, 'package.json'), 'utf8');
  } catch (error) {
    if (isMissingFileError(error)) {
      return undefined;
    }

    throw error;
  }

  try {
    const value: unknown = JSON.parse(content);

    if (isRecord(value)) {
      return value;
    }
  } catch {}
}

function getDependencyNames(pkg: PackageJson): Set<string> {
  const names = new Set<string>();

  for (const field of DEPENDENCY_FIELDS) {
    const dependencies = pkg[field];

    if (isRecord(dependencies)) {
      for (const name of Object.keys(dependencies)) {
        if (PACKAGE_NAME_PATTERN.test(name)) {
          names.add(name);
        }
      }
    }
  }

  return names;
}

/**
 * Lists `dir` and every directory above it, nearest first.
 */
export function getAncestorDirs(dir: string): string[] {
  const dirs = [dir];

  for (let parent = path.dirname(dir); parent !== dir;) {
    dirs.push(parent);

    dir = parent;
    parent = path.dirname(dir);
  }

  return dirs;
}

/**
 * Finds the directory of an installed package the way Node.js resolves it: in the nearest `node_modules` that has it.
 */
async function findPackage(name: string, fromDir: string) {
  const candidates = getAncestorDirs(fromDir).map((dir) =>
    path.join(dir, 'node_modules', name),
  );
  const packages = await Promise.all(candidates.map(readPackageJson));
  const index = packages.findIndex((pkg) => pkg !== undefined);

  if (index === -1) {
    return undefined;
  }

  return { dir: candidates[index]!, pkg: packages[index]! };
}

function getBinEntry(pkg: PackageJson, binName: string): string | undefined {
  const bin = pkg['bin'];

  if (typeof bin === 'string') {
    const name = pkg['name'];

    if (typeof name === 'string') {
      const unscopedName = name.slice(name.lastIndexOf('/') + 1);

      if (unscopedName === binName) {
        return bin;
      }
    }
  } else if (isRecord(bin)) {
    const entry = bin[binName];

    if (typeof entry === 'string') {
      return entry;
    }
  }
}

/**
 * Resolves a bin entry against its package directory, or returns nothing if it leads outside of it.
 */
function resolveBinFile(packageDir: string, entry: string): string | undefined {
  const file = path.resolve(packageDir, entry);
  const relative = path.relative(packageDir, file);

  if (
    relative === '' ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    return undefined;
  }

  return file;
}

async function isNodeScript(file: string): Promise<boolean> {
  if (NODE_SCRIPT_EXTENSIONS.has(path.extname(file))) {
    return true;
  }

  // read just the shebang: a bin may also be a large native executable
  const handle = await fsp.open(file);

  try {
    const bytes = new Uint8Array(128);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    const head = Buffer.from(bytes.buffer, 0, bytesRead);
    const lineEnd = head.indexOf('\n');
    const firstLine = head.toString(
      'utf8',
      0,
      lineEnd === -1 ? head.length : lineEnd,
    );

    return firstLine.startsWith('#!') && /\bnode\b/.test(firstLine);
  } finally {
    await handle.close();
  }
}

async function findBinFile(
  binName: string,
  projectDir: string,
  project: PackageJson,
): Promise<string | undefined> {
  const dependencies = await Promise.all(
    [...getDependencyNames(project)].map((name) =>
      findPackage(name, projectDir),
    ),
  );

  for (const dependency of dependencies) {
    const entry = dependency && getBinEntry(dependency.pkg, binName);
    const file = entry && resolveBinFile(dependency.dir, entry);

    if (file) {
      return file;
    }
  }
}

/**
 * Finds the bin named `binName` among the dependencies of the `package.json` files at or above `cwd`, nearest first, so
 * that a package in a monorepo can use the tools installed at its root.
 */
export async function findLocalBin(
  binName: string,
  cwd: string,
): Promise<LocalBin | undefined> {
  const dirs = getAncestorDirs(cwd);
  const packages = await Promise.all(dirs.map(readPackageJson));

  const files = await Promise.all(
    packages.map(async (pkg, index) =>
      pkg ? findBinFile(binName, dirs[index]!, pkg) : undefined,
    ),
  );

  for (const file of files) {
    if (file !== undefined) {
      // oxlint-disable-next-line no-await-in-loop
      return { file, isNodeScript: await isNodeScript(file) };
    }
  }
}
