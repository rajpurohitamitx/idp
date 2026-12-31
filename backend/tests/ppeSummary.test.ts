import { describe, expect, it } from 'vitest';
import { assessPpe, summarizePpe } from '../src/services/camera/ppeSummary';

const d = (type: string) => ({ type, confidence: 0.95, boundingBox: { x: 0, y: 0, width: 10, height: 10 } });

describe('PPE assessment fail-closed behaviour', () => {
  it('does not mark a person compliant when any required item is unknown', () => {
    const summary = summarizePpe([d('PERSON'), d('HELMET'), d('SAFETY_VEST'), d('GLOVES')], 0.6);
    expect(summary.shoes).toBe('UNKNOWN');
    expect(assessPpe(summary)).toBe('UNKNOWN');
  });
  it('reports a clear observed violation', () => {
    const summary = summarizePpe([d('PERSON'), d('NO_HELMET')], 0.6);
    expect(assessPpe(summary)).toBe('VIOLATION');
  });
  it('requires positive evidence for every baseline PPE item', () => {
    const summary = summarizePpe([d('PERSON'), d('HELMET'), d('SAFETY_VEST'), d('GLOVES'), d('SAFETY_SHOES')], 0.6);
    expect(assessPpe(summary)).toBe('COMPLIANT');
  });
});
