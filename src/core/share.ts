import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { Stack } from './types';
import { parseStack } from './stack';

const KEY = 's=';

/** Encode a stack into a URL fragment ("s=...") that holds the whole stack. */
export function encodeShare(stack: Stack): string {
  return KEY + compressToEncodedURIComponent(JSON.stringify(stack));
}

/** Read a stack back from a URL fragment. Returns null when the fragment holds none. Throws on a broken one. */
export function decodeShare(hash: string): Stack | null {
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!h.startsWith(KEY)) return null;
  const json = decompressFromEncodedURIComponent(h.slice(KEY.length));
  if (!json) throw new Error('The shared link is damaged or incomplete.');
  return parseStack(json);
}
