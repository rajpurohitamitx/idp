import { randomBytes } from 'node:crypto';
import { sha256 } from '../../utils/crypto';

/** Single-use code, stored hashed in Device.tokenHash. The "pair:" prefix can never match a device token. */
export function newPairing(now = Date.now(), ttlMs = 10 * 60_000) {
  const code = randomBytes(4).toString('hex').toUpperCase();
  const expires = now + ttlMs;
  return { code, expires, stored: `pair:${expires}:${sha256(code)}` };
}
export function pairingValid(stored: string | null | undefined, code: string, now = Date.now()) {
  const [tag, expires, hash] = (stored ?? '').split(':');
  return tag === 'pair' && now < Number(expires) && hash === sha256(code.trim().toUpperCase());
}
