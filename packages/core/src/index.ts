export * from './safety.js';
export * from './scheduler.js';
export const HARD_FLOOR_GAP_SECONDS = 15;
export function clampGap(requestedSeconds: number): number {
  return Math.max(requestedSeconds, HARD_FLOOR_GAP_SECONDS);
}
export * from './classifier.js';
export * from './composer.js';
export * from './sim.js';
export * from './person.js';
