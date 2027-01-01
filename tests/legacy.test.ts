import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { loadLegacy } from './legacy';

const dir = new URL('./fixtures/old-saves/', import.meta.url);
const fixtures = readdirSync(dir).filter(f => f.endsWith('.json'));

describe('old version (reference)', () => {
  const SB = loadLegacy();
  it('has fixtures', () => expect(fixtures.length).toBeGreaterThanOrEqual(3));
  for (const f of fixtures) it(`loads ${f}`, () => {
    const st = SB.migrate(JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
    expect(st.name).toBeTruthy();
    expect(st.level).toBeGreaterThan(0);
  });
});
