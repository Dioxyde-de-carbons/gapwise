import { normalizeStack, validateStack, type Stack } from './core';

const CURRENT = 'gapwise:current';
const LIBRARY = 'gapwise:library';
const THEME = 'gapwise:theme';

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function asStack(raw: unknown): Stack | null {
  const n = normalizeStack(raw);
  return validateStack(n).length === 0 ? (n as Stack) : null;
}

export function loadCurrent(): Stack | null {
  const t = safeGet(CURRENT);
  if (!t) return null;
  try {
    return asStack(JSON.parse(t));
  } catch {
    return null;
  }
}

export function saveCurrent(stack: Stack): boolean {
  return safeSet(CURRENT, JSON.stringify(stack));
}

export function loadLibrary(): Stack[] {
  const t = safeGet(LIBRARY);
  if (!t) return [];
  try {
    const arr = JSON.parse(t);
    if (!Array.isArray(arr)) return [];
    return arr.map(asStack).filter((s): s is Stack => s !== null);
  } catch {
    return [];
  }
}

/** Save a stack to the library under its name, replacing one of the same name. */
export function saveToLibrary(stack: Stack): Stack[] {
  const lib = loadLibrary().filter((s) => s.name !== stack.name);
  lib.unshift(stack);
  safeSet(LIBRARY, JSON.stringify(lib));
  return lib;
}

export function removeFromLibrary(name: string): Stack[] {
  const lib = loadLibrary().filter((s) => s.name !== name);
  safeSet(LIBRARY, JSON.stringify(lib));
  return lib;
}

export type Theme = 'auto' | 'paper' | 'blueprint';

export function loadTheme(): Theme {
  const t = safeGet(THEME);
  return t === 'paper' || t === 'blueprint' ? t : 'auto';
}

export function saveTheme(t: Theme): void {
  safeSet(THEME, t);
}
