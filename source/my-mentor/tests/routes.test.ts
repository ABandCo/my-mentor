import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const SRC = new URL('../src/', import.meta.url).pathname;
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f));

/** Every in-app route that code navigates to must have a screen file, so a moved or renamed screen cannot leave a dead link. */
test('every route used by router.push/navigate and notification routes has a screen', () => {
  const used = new Set<string>();
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:router\.(?:push|navigate|replace)\(\s*|route:\s*|\bt?o:\s*|\['[^'\]]*',\s*|href=)['"`](\/[a-z][a-z0-9-]*)(?:[?'"`/$])/g)) used.add(m[1]);
  }
  assert.ok(used.size >= 8, `found ${used.size} routes`);
  for (const r of used) {
    const name = r.slice(1);
    const ok = [`app/${name}.tsx`, `app/(tabs)/${name}.tsx`, `app/${name}/index.tsx`, `app/${name}/[id].tsx`].some((p) => existsSync(join(SRC, p)));
    assert.ok(ok, `route ${r} has no screen file`);
  }
});

test('the Goals tab, the full goal tree and Time Mentor exist; no duplicate /goals route', () => {
  assert.ok(existsSync(join(SRC, 'app/(tabs)/goals.tsx')));
  assert.ok(existsSync(join(SRC, 'app/goal-tree.tsx')));
  assert.ok(existsSync(join(SRC, 'app/time-mentor.tsx')));
  assert.ok(!existsSync(join(SRC, 'app/goals.tsx')), 'app/goals.tsx would collide with the tab');
});
