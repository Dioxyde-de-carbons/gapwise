import { describe, expect, it, vi } from 'vitest';
import { EXAMPLES } from '../src/core';
import { loadCurrent, loadLibrary, loadTheme, removeFromLibrary, saveCurrent, saveTheme, saveToLibrary } from '../src/storage';

describe('storage', () => {
  it('saves and loads the current stack', () => {
    expect(loadCurrent()).toBeNull();
    expect(saveCurrent(EXAMPLES[0].stack)).toBe(true);
    expect(loadCurrent()).toEqual(EXAMPLES[0].stack);
  });
  it('ignores damaged data', () => {
    localStorage.setItem('gapwise:current', '{bad');
    expect(loadCurrent()).toBeNull();
    localStorage.setItem('gapwise:current', '{"units":"cm"}');
    expect(loadCurrent()).toBeNull();
    localStorage.setItem('gapwise:library', '{bad');
    expect(loadLibrary()).toEqual([]);
    localStorage.setItem('gapwise:library', '{"a":1}');
    expect(loadLibrary()).toEqual([]);
    localStorage.setItem('gapwise:library', JSON.stringify([EXAMPLES[0].stack, { nope: true, units: 'cm' }]));
    expect(loadLibrary()).toHaveLength(1);
  });
  it('keeps a library keyed by name', () => {
    saveToLibrary(EXAMPLES[0].stack);
    saveToLibrary(EXAMPLES[1].stack);
    const lib = saveToLibrary({ ...EXAMPLES[0].stack, description: 'v2' });
    expect(lib.map((s) => s.name)).toEqual(['3D-printed box lid', 'Gear shaft end play']);
    expect(lib[0].description).toBe('v2');
    expect(removeFromLibrary('3D-printed box lid').map((s) => s.name)).toEqual(['Gear shaft end play']);
  });
  it('remembers the theme', () => {
    expect(loadTheme()).toBe('auto');
    saveTheme('blueprint');
    expect(loadTheme()).toBe('blueprint');
    localStorage.setItem('gapwise:theme', 'neon');
    expect(loadTheme()).toBe('auto');
  });
  it('survives storage that throws (private mode, quota)', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(loadCurrent()).toBeNull();
    expect(saveCurrent(EXAMPLES[0].stack)).toBe(false);
    expect(loadTheme()).toBe('auto');
    expect(saveToLibrary(EXAMPLES[0].stack)).toHaveLength(1);
    get.mockRestore();
    set.mockRestore();
  });
});
