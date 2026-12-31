import type { Detection } from '../../types';

export type PpeItemStatus = 'PRESENT' | 'MISSING' | 'UNKNOWN';
export interface PpeSummary { helmet: PpeItemStatus; vest: PpeItemStatus; gloves: PpeItemStatus; shoes: PpeItemStatus; goggles: PpeItemStatus; mask: PpeItemStatus; harness: PpeItemStatus; personDetected: boolean; violations: string[] }

const POS: Record<string, keyof Omit<PpeSummary, 'personDetected' | 'violations'>> = { HELMET: 'helmet', SAFETY_VEST: 'vest', GLOVES: 'gloves', SAFETY_SHOES: 'shoes', GOGGLES: 'goggles', MASK: 'mask', HARNESS: 'harness' };
const NEG: Record<string, keyof Omit<PpeSummary, 'personDetected' | 'violations'>> = { NO_HELMET: 'helmet', NO_SAFETY_VEST: 'vest', NO_GLOVES: 'gloves', NO_SAFETY_SHOES: 'shoes', NO_GOGGLES: 'goggles', NO_MASK: 'mask', NO_HARNESS: 'harness' };

export function summarizePpe(detections: Detection[], minConfidence: number): PpeSummary {
  const s: PpeSummary = { helmet: 'UNKNOWN', vest: 'UNKNOWN', gloves: 'UNKNOWN', shoes: 'UNKNOWN', goggles: 'UNKNOWN', mask: 'UNKNOWN', harness: 'UNKNOWN', personDetected: false, violations: [] };
  for (const d of detections) {
    if (d.confidence < minConfidence) continue;
    if (d.type === 'PERSON') s.personDetected = true;
    if (POS[d.type]) s[POS[d.type]] = 'PRESENT';
    if (NEG[d.type]) { s[NEG[d.type]] = 'MISSING'; s.violations.push(d.type); }
  }
  return s;
}
export type PpeAssessment = 'COMPLIANT' | 'VIOLATION' | 'UNKNOWN';

// Fail closed: absence of a detected violation is not proof of compliance.
// All four baseline items must be positively observed before COMPLIANT is emitted.
export function assessPpe(s: PpeSummary): PpeAssessment {
  if (!s.personDetected) return 'UNKNOWN';
  if (s.violations.length > 0) return 'VIOLATION';
  const required: Array<keyof Omit<PpeSummary, 'personDetected' | 'violations'>> = ['helmet', 'vest', 'gloves', 'shoes'];
  if (required.some((item) => s[item] !== 'PRESENT')) return 'UNKNOWN';
  return 'COMPLIANT';
}

export const isPpeCompliant = (s: PpeSummary) => assessPpe(s) === 'COMPLIANT';
