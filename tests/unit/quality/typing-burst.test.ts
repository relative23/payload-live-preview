/**
 * The interaction gate counts what one burst of typing costs. A gap inside the
 * burst, most often a stalled host, makes the runtime see two, so the gate has
 * to tell such a burst from a runtime that asks too often, and must not excuse
 * the second with the first.
 */

import { describe, expect, it } from 'vitest';
import { longestGapMs, typeUndisturbed } from '../../../scripts/typing-burst';

/** Hands out the prepared bursts in order and says how many were typed. */
function typist(gaps: readonly number[], requests: readonly number[] = []) {
  let typed = 0;
  return {
    typed: () => typed,
    type: () => {
      const burst = { longestGapMs: gaps[typed] ?? 31, requests: requests[typed] ?? 2 };
      typed += 1;
      return Promise.resolve(burst);
    },
  };
}

describe('longestGapMs', () => {
  it('spans from the start of one keystroke to the end of the next', () => {
    expect(
      longestGapMs([
        { startedAtMs: 0, finishedAtMs: 1 },
        { startedAtMs: 31, finishedAtMs: 32 },
        { startedAtMs: 62, finishedAtMs: 64 },
      ]),
    ).toBe(33);
  });

  it('sees a stall inside a keystroke as well as one between two', () => {
    expect(
      longestGapMs([
        { startedAtMs: 0, finishedAtMs: 1 },
        { startedAtMs: 31, finishedAtMs: 56 },
        { startedAtMs: 87, finishedAtMs: 88 },
      ]),
    ).toBe(57);
  });
});

describe('typeUndisturbed', () => {
  it('judges the first burst that kept its rhythm, whatever it cost', async () => {
    const { type, typed } = typist([31, 31], [18, 2]);
    const { burst, disturbed } = await typeUndisturbed('a field', type);
    expect(burst.requests).toBe(18);
    expect(disturbed).toEqual([]);
    expect(typed()).toBe(1);
  });

  it('types a stalled burst again and keeps it out of the count', async () => {
    const { type, typed } = typist([57, 31], [3, 2]);
    const { burst, disturbed } = await typeUndisturbed('a field', type);
    expect(burst.requests).toBe(2);
    expect(disturbed).toEqual([{ longestGapMs: 57, requests: 3 }]);
    expect(typed()).toBe(2);
  });

  it('does not take a stalled burst for good news either', async () => {
    const { type } = typist([57, 31], [2, 18]);
    expect((await typeUndisturbed('a field', type)).burst.requests).toBe(18);
  });

  it('counts a gap of 49 ms as a stall, because the window is timed in whole milliseconds', async () => {
    expect((await typeUndisturbed('a field', typist([49, 31]).type)).disturbed).toHaveLength(1);
    expect((await typeUndisturbed('a field', typist([48.9, 31]).type)).disturbed).toHaveLength(0);
  });

  it('fails after five stalled bursts instead of passing without a measurement', async () => {
    const { type, typed } = typist([57, 60, 51, 50, 72.4, 31]);
    await expect(typeUndisturbed('a field', type)).rejects.toThrow(
      'a field: no burst out of 5 kept its keystrokes inside the 50 ms merge window (longest gaps 57.0, 60.0, 51.0, 50.0, 72.4 ms); the host stalled, or the runtime held the thread',
    );
    expect(typed()).toBe(5);
  });
});
