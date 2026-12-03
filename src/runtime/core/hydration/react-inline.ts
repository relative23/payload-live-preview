/** React hydration prelude: an IIFE leaving `__LIVE_PREVIEW_HYDRATION__`, emitted only when `hydration: 'react'`. */
import { armReactCommitSignal, whenReactCommitted, type HydrationOutcome } from './hydration';

export const arm = armReactCommitSignal;

export function wait(
  _root: Document | Element,
  onSettled: (outcome: HydrationOutcome) => void,
): (() => void) | null {
  return whenReactCommitted(onSettled);
}
