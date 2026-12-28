// The current step in cooking mode, remembered on this device: closing cooking mode by accident,
// or a page reload, continues at the same step. Forgotten at „Wie war’s?“ (cooked to the end), at
// the first step, and after half a day (the next time someone cooks it).
import { useLayoutEffect, useState } from 'preact/hooks';

const KEEP_FOR_MS = 12 * 60 * 60 * 1000;

type SavedStep = { stepIndex: number; savedAt: number };

/** `stepCount` includes the last screen, „Wie war’s?“. */
export function useCookingStep(recipeId: string, stepCount: number) {
  const storageKey = `cooking-step:${recipeId}`;
  const lastIndex = stepCount - 1;
  const [stepIndex, setStepIndex] = useState(0);

  // Not as the initial state: the server renders the first step, and hydration needs the same.
  // Before paint, so that the first step doesn't flash.
  useLayoutEffect(() => {
    const saved = readStep(storageKey);
    // The recipe may have fewer steps by now
    if (saved !== undefined && saved < lastIndex) setStepIndex(saved);
  }, []);

  function goTo(index: number) {
    const next = Math.min(Math.max(index, 0), lastIndex);
    setStepIndex(next);
    if (next === 0 || next === lastIndex) localStorage.removeItem(storageKey);
    else {
      const saved: SavedStep = { stepIndex: next, savedAt: Date.now() };
      localStorage.setItem(storageKey, JSON.stringify(saved));
    }
  }

  return {
    stepIndex,
    goToPrevious: () => goTo(stepIndex - 1),
    goToNext: () => goTo(stepIndex + 1),
  };
}

function readStep(storageKey: string) {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return undefined;
  const { stepIndex, savedAt } = JSON.parse(saved) as SavedStep;
  return Date.now() - savedAt < KEEP_FOR_MS ? stepIndex : undefined;
}
