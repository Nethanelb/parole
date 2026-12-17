/**
 * Sealed reports: text locked with a public key, so the child app can lock a report that only
 * the holder of the private key can read (S19c). The app ships the public key; the private
 * key stays in a git-ignored `.env` on the parents' PC.
 *
 * Format: `PAROLE1.` + base64url(ephemeral public key (65 bytes, raw P-256) + IV (12 bytes) +
 * AES-GCM ciphertext of the deflated text). Each seal uses a fresh ECDH key pair, so two
 * reports never share a key. Plain WebCrypto: the same code runs in browsers and Node.
 */

export const SEAL_PREFIX = 'PAROLE1.';
/** Finds a sealed text inside a longer one (an issue body, a pasted message). */
export const SEAL_PATTERN = /PAROLE1\.[A-Za-z0-9_-]+/g;

const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const;
const AES = { name: 'AES-GCM', length: 256 } as const;
const KEY_BYTES = 65;
const IV_BYTES = 12;

export interface KeyPair {
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

export async function generateKeys(): Promise<KeyPair> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveKey']);
  const [publicJwk, privateJwk] = await Promise.all([
    crypto.subtle.exportKey('jwk', pair.publicKey),
    crypto.subtle.exportKey('jwk', pair.privateKey),
  ]);
  return { publicJwk, privateJwk };
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const bin = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Locks `text` for the holder of the private key matching `publicJwk`. */
export async function seal(text: string, publicJwk: JsonWebKey): Promise<string> {
  const recipient = await crypto.subtle.importKey('jwk', publicJwk, CURVE, false, []);
  const eph = await crypto.subtle.generateKey(CURVE, true, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'ECDH', public: recipient },
    eph.privateKey,
    AES,
    false,
    ['encrypt'],
  );
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const packed = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, packed as BufferSource),
  );
  const epk = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const all = new Uint8Array(epk.length + iv.length + ct.length);
  all.set(epk, 0);
  all.set(iv, epk.length);
  all.set(ct, epk.length + iv.length);
  return SEAL_PREFIX + toBase64Url(all);
}

/** Unlocks a sealed text; throws if it was changed or locked for another key. */
export async function unseal(sealed: string, privateJwk: JsonWebKey): Promise<string> {
  if (!sealed.startsWith(SEAL_PREFIX)) throw new Error('not a sealed Parole report');
  const all = fromBase64Url(sealed.slice(SEAL_PREFIX.length));
  if (all.length <= KEY_BYTES + IV_BYTES) throw new Error('sealed report too short');
  const epk = all.slice(0, KEY_BYTES);
  const iv = all.slice(KEY_BYTES, KEY_BYTES + IV_BYTES);
  const ct = all.slice(KEY_BYTES + IV_BYTES);
  const mine = await crypto.subtle.importKey('jwk', privateJwk, CURVE, false, ['deriveKey']);
  const theirs = await crypto.subtle.importKey('raw', epk, CURVE, false, []);
  const key = await crypto.subtle.deriveKey({ name: 'ECDH', public: theirs }, mine, AES, false, [
    'decrypt',
  ]);
  const packed = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct));
  return new TextDecoder().decode(await pipe(packed, new DecompressionStream('deflate-raw')));
}
