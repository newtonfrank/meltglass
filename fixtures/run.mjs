// Installs the packed tarballs into throwaway copies of each fixture, the way a user would, and runs its check.
// Run `pnpm build` first.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'meltglass-fixtures-'));
const names = ['react18-cjs', 'next-app'];
const run = (cwd, ...args) => execFileSync('corepack', ['pnpm', ...args], { cwd, stdio: 'inherit' });

try {
  for (const name of ['core', 'react']) run(join(root, 'packages', name), 'pack', '--out', join(work, `${name}.tgz`));
  for (const name of names) {
    const cwd = join(work, name);
    cpSync(join(root, 'fixtures', name), cwd, { recursive: true });
    const manifest = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
    const tarballs = { meltglass: 'file:../core.tgz', '@meltglass/react': 'file:../react.tgz' };
    Object.assign(manifest.dependencies, tarballs);
    manifest.packageManager = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).packageManager;
    manifest.pnpm = { overrides: tarballs };
    writeFileSync(join(cwd, 'package.json'), JSON.stringify(manifest, null, 2));
    run(cwd, 'install', '--ignore-workspace', '--no-frozen-lockfile');
  }

  for (const name of names) run(join(work, name), 'run', 'check');
} finally {
  rmSync(work, { recursive: true, force: true });
}
