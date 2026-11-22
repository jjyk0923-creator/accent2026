import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '@/app/manifest';

describe('web app manifest', () => {
  const m = manifest();

  it('is installable as a standalone app starting at the root', () => {
    expect(m.name).toBe('팔도말싸미');
    expect(m.short_name).toBe('팔도말싸미');
    expect(m.start_url).toBe('/');
    expect(m.display).toBe('standalone');
    expect(m.lang).toBe('ko');
  });

  it('declares 192px and 512px icons that exist in public/', () => {
    const sizes = (m.icons ?? []).map((i) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    for (const icon of m.icons ?? []) {
      expect(existsSync(join('public', icon.src)), icon.src).toBe(true);
    }
  });

  it('includes a maskable icon for Android home screens', () => {
    expect((m.icons ?? []).some((i) => i.purpose === 'maskable')).toBe(true);
  });
});
