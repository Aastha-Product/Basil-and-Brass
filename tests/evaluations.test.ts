import { describe, expect, it } from 'vitest';
import { CASES, runCase } from '@/lib/evaluations';

describe('evaluation scenarios (the Tests page)', () => {
  for (const c of CASES) {
    it(c.title, async () => {
      const r = await runCase(c.id);
      expect(r.error).toBeUndefined();
      expect(r.checks.filter((x) => !x.pass)).toEqual([]);
      expect(r.pass).toBe(true);
    });
  }
});
