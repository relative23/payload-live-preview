/**
 * One burst of typing, and whether it stayed one. The interaction gate counts
 * what a burst costs, and the runtime starts a new count once its merge window
 * passes without a keystroke: a gap that long, most often a stalled host, turns
 * one burst into two. Its count answers another question, so it is typed again;
 * a burst that kept its rhythm is judged as it stands.
 */

/**
 * The runtime's merge window, its default debounce. Written out and not
 * imported: a runtime that closes the window sooner has to show up as more
 * requests, not as a gap in the typing.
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
 * this never understates the gap. It counts the time a keystroke's handler held
 * the thread, so a slow runtime and a stalled host look the same from here.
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
    `${scenario}: no burst out of ${String(BURST_ATTEMPTS)} kept its keystrokes inside the ${String(MERGE_WINDOW_MS)} ms merge window (longest gaps ${gaps} ms); the host stalled, or the runtime held the thread`,
  );
}
