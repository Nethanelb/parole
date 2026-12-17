#!/usr/bin/env node
// Dependency guard: fails if a workspace package breaks the repo's dependency rules.
// Rules (see docs/architecture.md):
//   - core depends on nothing in the repo
//   - content depends on core only
//   - ui depends on nothing in the repo
//   - sealed depends on nothing in the repo
//   - no package depends on an app
//   - in the child app, only src/data/ imports dexie or data/db (games never touch storage)
//   - in the child app, src/games/ never imports src/data or src/audio (the runner does that)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

/** Allowed internal deps per package; packages not listed may use any non-app package. */
const ALLOWED = {
  '@parole/core': [],
  '@parole/content': ['@parole/core'],
  '@parole/ui': [],
  '@parole/sealed': [],
};

function readWorkspace(dir) {
  const base = join(root, dir);
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(base, e.name, 'package.json')))
    .map((e) => {
      const file = join(dir, e.name, 'package.json');
      return { file, kind: dir, pkg: JSON.parse(readFileSync(join(root, file), 'utf8')) };
    });
}

const workspaces = [
  ...readWorkspace('packages'),
  ...readWorkspace('apps'),
  ...readWorkspace('tools'),
];
const internal = new Set(workspaces.map((w) => w.pkg.name));
const apps = new Set(workspaces.filter((w) => w.kind === 'apps').map((w) => w.pkg.name));

const errors = [];
for (const { file, kind, pkg } of workspaces) {
  const deps = new Set(
    FIELDS.flatMap((f) => Object.keys(pkg[f] ?? {})).filter((d) => internal.has(d)),
  );
  for (const dep of deps) {
    if (kind === 'packages' && apps.has(dep)) {
      errors.push(
        `${file}: ${pkg.name} depends on the app ${dep}; packages must never depend on apps`,
      );
    }
    const allowed = ALLOWED[pkg.name];
    if (allowed && !allowed.includes(dep)) {
      const rule = allowed.length
        ? `may depend only on ${allowed.join(', ')}`
        : 'must not depend on anything in the repo';
      errors.push(`${file}: ${pkg.name} ${rule}, but depends on ${dep}`);
    }
  }
}

/** Files under `dir`, recursively, that match `ext`. */
function sourceFiles(dir, ext = /\.(ts|tsx)$/) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(path, ext);
    return ext.test(e.name) ? [path] : [];
  });
}

const childSrc = join(root, 'apps', 'child', 'src');
const dataDir = join(childSrc, 'data');
const STORAGE_IMPORT = /(?:from|import)\s*\(?\s*['"](dexie|[./]*data\/db)['"]/;
for (const path of sourceFiles(childSrc)) {
  if (path.startsWith(join(dataDir, '/'))) continue;
  if (STORAGE_IMPORT.test(readFileSync(path, 'utf8'))) {
    const rel = path.slice(root.length + 1).replaceAll('\\', '/');
    errors.push(`${rel}: only apps/child/src/data/ may import dexie or data/db; use the repos`);
  }
}

const gamesDir = join(childSrc, 'games');
const GAME_FORBIDDEN = /(?:from|import)\s*\(?\s*['"](?:\.\.\/)+(data|audio)(?:\/[^'"]*)?['"]/;
for (const path of sourceFiles(gamesDir)) {
  const match = readFileSync(path, 'utf8').match(GAME_FORBIDDEN);
  if (match) {
    const rel = path.slice(root.length + 1).replaceAll('\\', '/');
    errors.push(
      `${rel}: games must not import src/${match[1]}; they get items and playClip from the session runner`,
    );
  }
}

if (errors.length) {
  console.error('Dependency rules broken:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`Dependency rules OK (${workspaces.length} workspace packages checked).`);
