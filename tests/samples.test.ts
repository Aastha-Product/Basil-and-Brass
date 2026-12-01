import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateWorkbook } from '@/lib/validate';

describe('sample workbooks', () => {
  for (const [f, n] of [['BasilBrass_Sample_5_guests.xlsx', 5], ['BasilBrass_Sample_Assignment_20_guests.xlsx', 20], ['BasilBrass_Sample_50_guests.xlsx', 50]] as const) {
    it(`${f} is valid with ${n} guests, all on example.com`, async () => {
      const v = await validateWorkbook(readFileSync(`public/samples/${f}`));
      expect(v.ok).toBe(true);
      if (v.ok) { expect(v.guests).toHaveLength(n); expect(v.guests.every((g) => g.email.endsWith('@example.com'))).toBe(true); }
    });
  }
  it('the broken sample lists several problems', async () => {
    const v = await validateWorkbook(readFileSync('public/samples/BasilBrass_Sample_Invalid.xlsx'));
    expect(v.ok).toBe(false);
    if (!v.ok) { console.log(v.problems); expect(v.problems.length).toBeGreaterThanOrEqual(3); }
  });
});
