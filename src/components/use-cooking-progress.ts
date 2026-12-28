// The current step in cooking mode and the ingredients ticked off, remembered on this device:
// closing cooking mode by accident, or a page reload, continues where it was. Forgotten at „Wie
// war’s?“ (cooked to the end) and after half a day (the next time someone cooks it).
import { useLayoutEffect, useState } from 'preact/hooks';

const KEEP_FOR_MS = 12 * 60 * 60 * 1000;

type SavedProgress = { stepIndex: number; ticked: string[]; savedAt: number };

/** `stepCount` includes the last screen, „Wie war’s?“. */
export function useCookingProgress(recipeId: string, stepCount: number) {
  const storageKey = `cooking-progress:${recipeId}`;
  const lastIndex = stepCount - 1;
  const [stepIndex, setStepIndex] = useState(0);
  const [ticked, setTicked] = useState<string[]>([]);

  // Not as the initial state: the server renders the first step, and hydration needs the same.
  // Before paint, so that the first step doesn't flash.
  useLayoutEffect(() => {
    const saved = readProgress(storageKey);
    // The recipe may have fewer steps by now
    if (!saved || saved.stepIndex >= lastIndex) return;
    setStepIndex(saved.stepIndex);
    setTicked(saved.ticked);
  }, []);

  function update(nextIndex: number, nextTicked: string[]) {
    setStepIndex(nextIndex);
    setTicked(nextTicked);
    if (nextIndex === lastIndex) localStorage.removeItem(storageKey);
    else {
      const saved: SavedProgress = {
        stepIndex: nextIndex,
        ticked: nextTicked,
        savedAt: Date.now(),
      };
      localStorage.setItem(storageKey, JSON.stringify(saved));
    }
  }

  const tickId = (ingredientIndex: number) => `${stepIndex}-${ingredientIndex}`;

  return {
    stepIndex,
    goToPrevious: () => update(Math.max(stepIndex - 1, 0), ticked),
    goToNext: () => update(Math.min(stepIndex + 1, lastIndex), ticked),
    /** Both take the position of an ingredient in the current step */
    isTicked: (ingredientIndex: number) => ticked.includes(tickId(ingredientIndex)),
    toggleTicked(ingredientIndex: number) {
      const id = tickId(ingredientIndex);
      const others = ticked.filter((other) => other !== id);
      update(stepIndex, others.length < ticked.length ? others : [...ticked, id]);
    },
  };
}

function readProgress(storageKey: string) {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return undefined;
  const progress = JSON.parse(saved) as SavedProgress;
  return Date.now() - progress.savedAt < KEEP_FOR_MS ? progress : undefined;
}
