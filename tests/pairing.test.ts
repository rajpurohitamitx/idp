import { describe, it, expect } from 'vitest';
import { newPairing, pairingValid } from '../src/services/device/pairing';

describe('pairing codes', () => {
  const p = newPairing(1000, 500);
  it('accepts the right code, any case', () => expect(pairingValid(p.stored, p.code.toLowerCase(), 1200)).toBe(true));
  it('rejects a wrong code', () => expect(pairingValid(p.stored, 'WRONG', 1200)).toBe(false));
  it('rejects an expired code', () => expect(pairingValid(p.stored, p.code, 1500)).toBe(false));
  it('rejects a normal token hash or nothing', () => {
    expect(pairingValid('ab'.repeat(32), p.code, 1200)).toBe(false);
    expect(pairingValid(null, p.code, 1200)).toBe(false);
  });
});
