/**
 * One burst of typing, and whether the host let it be one. The interaction gate
 * counts what a burst costs, and the runtime starts a new count once its merge
 * window passes without a keystroke: a host that stalls that long turns one
 * burst into two. Such a burst says nothing about the runtime, so it is typed
 * again; one that kept its rhythm is judged as it stands.
 */

/**
 * The runtime's merge window, its default debounce. Written out and not
 * imported: a runtime that closes the window sooner has to show up as more
 * requests, not as a stalled host.
 */
export const MERGE_WINDOW_MS = 50;
/** The runtime reads whole milliseconds, so the window can close up to one early. */
const CLOCK_STEP_MS = 1;
export const BURST_ATTEMPTS = 5;

export interface Keystroke {
  readonly startedAtMs: number;
  readonly finishedAtMs: number;
}

export interface Burst {
  readonly longestGapMs: number;
}

/**
 * The most the runtime can have waited between two keystrokes: from the start
 * of one to the end of the next. It reads its clock somewhere inside each, so
 * this counts a stall in the handler as well and never understates the gap.
 */
export function longestGapMs(keystrokes: readonly Keystroke[]): number {
  let longest = 0;
  for (const [index, { finishedAtMs }] of keystrokes.entries()) {
    const previous = keystrokes[index - 1];
    if (previous !== undefined) longest = Math.max(longest, finishedAtMs - previous.startedAtMs);
  }
  return longest;
}

/**
 * Types until one burst keeps every gap inside the window, and returns that
 * one whatever it cost. The burst's own numbers never decide about another
 * attempt: that would be repeating until they fit.
 */
export async function typeUndisturbed<B extends Burst>(
  scenario: string,
  type: () => Promise<B>,
): Promise<{ readonly burst: B; readonly disturbed: readonly B[] }> {
  const disturbed: B[] = [];
  while (disturbed.length < BURST_ATTEMPTS) {
    const burst = await type();
    if (burst.longestGapMs < MERGE_WINDOW_MS - CLOCK_STEP_MS) return { burst, disturbed };
    disturbed.push(burst);
  }
  const gaps = disturbed.map((burst) => burst.longestGapMs.toFixed(1)).join(', ');
  throw new Error(
    `${scenario}: the host stalled in ${String(BURST_ATTEMPTS)} bursts out of ${String(BURST_ATTEMPTS)} (longest gaps ${gaps} ms), so none measured the runtime`,
  );
}
