// Finds the ingredients a cooking step uses, by looking for their names in the step's free text
// („Mehl und Butter verrühren“). An ingredient belongs to the step that uses it first; a step that
// uses only a part gets that part („80 % des Mehls“, later „das restliche Mehl“). When a name fits
// several lines equally well (sugar for the dough and for the filling), it is left out: no amount
// is better than a wrong one.

import type { IngredientLine } from './ingredients.ts';

export type IngredientItem = Extract<IngredientLine, { kind: 'item' }>;

export type StepIngredient = {
  item: IngredientItem;
  /** The part of the amount this step uses: 0.8 for „80 % des Mehls“; missing → all of it */
  share?: number;
  /** What earlier steps left over; without `share`, it isn't known how much that is */
  isRest?: boolean;
};

/** An ingredient line prepared for the search, and how much of it the steps so far have used. */
type Candidate = {
  item: IngredientItem;
  names: string[]; // stems: "weiche Butter oder Margarine" → butt, margarin
  adjectives: string[]; // → weich
  purposes: string[]; // what the line says it's for: "50 g Zucker zum Bestreuen" → bestreu
  heading: string;
  used: boolean; // by an earlier step
  sharesTaken: number; // the known parts taken: 0.8 after „80 % des Mehls“
  takenUnknown: boolean; // „etwas Mehl“: some of it, but not how much
};

/** How much of an ingredient the words before its name ask for. */
type Portion = { kind: 'all' | 'rest' | 'some' } | { kind: 'share'; share: number };

const WORD = /[\p{L}-]+/gu;
const STARTS_UPPERCASE = /^\p{Lu}/u;

/** What the line is for, after its name: "Butter zum Bestreichen", "Zucker (für den Guss)" */
const PURPOSE = /(?:^|[\s(])(?:für|fürs|zum|zur)\s.*$/;
/** Other words that end the name: "Zwiebel in Ringen", "Würstchen + 1 EL Senf" */
const NAME_END = /\s(?:nach|in|mit|am|aus|\+)\s/;

const CONJUNCTION = /^(?:und|oder)$/;

/** Endings that don't change what a word names: Knoblauch(zehe), Kakao(pulver), Mehl(sorten). */
const NEUTRAL_ENDING =
  /(?<=.{3})(?:en|e|n)?(?:pulv|extrakt|zeh|blatt|wurfel|scheib|stuck|streif|ring|brustfilet|filet|flock|schot|sort)$/;

/** Things that aren't cooked with, under a heading of their own or as a single line */
const EQUIPMENT_HEADING = /^(?:außerdem|zubehör)/i;
const EQUIPMENT_LINE = /Backpapier|für (?:die|das) \S*(?:Form|Schüssel|Blech)/i;

/** „alle Zutaten“, „mit allen übrigen Teigzutaten“ */
const ALL_INGREDIENTS =
  /(?:[Aa]lle[nr]?|(?:[Dd]ie|den) (?:übrigen|restlichen))\s+(?:[a-zäöüß]+\s+)*([A-ZÄÖÜ][a-zäöüß]*)?(?:Z|z)utaten/;

/** „Alles vermischen“ at the start of a recipe; later on it means what is already in the bowl. */
const EVERYTHING = /^Alles\s/;

// The words right before a name: „die Hälfte der weichen Butter“, „das restliche Mehl“
const ADJECTIVES = String.raw`((?:[a-zäöüß]+\s+){0,2})$`;
const OF = String.raw`\s+(?:des|der|vom|von)\s+`;
const ADJECTIVES_BEFORE = new RegExp(ADJECTIVES);
const PERCENT_BEFORE = new RegExp(String.raw`(\d+)\s*%${OF}${ADJECTIVES}`);
const FRACTION_BEFORE = new RegExp(
  String.raw`(Hälfte|(?:[Ee]in|[Zz]wei) Drittel|(?:[Ee]in|[Dd]rei) Viertel|[123]/[234])${OF}${ADJECTIVES}`,
);
const REST_BEFORE = new RegExp(String.raw`(?:[Rr]estliche|[Üü]brige)[a-z]*\s+${ADJECTIVES}`);
const SOME_BEFORE = new RegExp(
  String.raw`(?:[Ee]twas|wenig|(?:Teil|Schluck|Schuss|Klecks|Prise)(?:${OF})?)\s*${ADJECTIVES}`,
);
/** „3 EL Öl“: the step says itself how much. */
const AMOUNT_BEFORE = new RegExp(
  String.raw`\d\s*(?:g|kg|ml|l|EL|TL|Prisen?|Päckchen)\s+${ADJECTIVES}`,
);
/** „70 % der Schokolade und der Nüsse“: the share goes on. */
const SHARE_GOES_ON = /^\s+und\s+(?:des|der)\s+$/;
const BOTH_BEFORE = /(?:[Bb]eide|[Aa]lle)[nr]?\s+$/;

const FRACTIONS: Record<string, number> = {
  '1/2': 1 / 2,
  '1/3': 1 / 3,
  '2/3': 2 / 3,
  '1/4': 1 / 4,
  '3/4': 3 / 4,
  hälfte: 1 / 2,
  'ein drittel': 1 / 3,
  'zwei drittel': 2 / 3,
  'ein viertel': 1 / 4,
  'drei viertel': 3 / 4,
};

/** The ingredients of each step, in the order of the steps. */
export function matchStepIngredients(
  steps: { text: string; section?: string }[],
  ingredients: IngredientLine[],
) {
  const candidates = toCandidates(ingredients);
  return steps.map((step) => {
    const found = findInStep(step, candidates);
    // „Mit Salz und Pfeffer abschmecken“: without any amount there is nothing to look up
    return found.some(({ item }) => item.quantity) ? found : [];
  });
}

function toCandidates(ingredients: IngredientLine[]) {
  const candidates: Candidate[] = [];
  let heading = '';
  for (const line of ingredients) {
    if (line.kind === 'heading') heading = line.text;
    else if (!isEquipment(line, heading)) candidates.push(toCandidate(line, heading));
  }
  return candidates;
}

function isEquipment(item: IngredientItem, heading: string) {
  return !item.quantity && (EQUIPMENT_HEADING.test(heading) || EQUIPMENT_LINE.test(item.text));
}

function toCandidate(item: IngredientItem, heading: string) {
  const text = item.quantity?.rest ?? item.text;
  const nameText = text
    .replace(PURPOSE, '')
    .replace(/\([^)]*\)?/g, ' ')
    .split(NAME_END)[0];
  // "Salz, Pfeffer" are two names, but in "1 Zwiebel, fein gehackt" the comma ends the name
  const parts = item.quantity ? nameText.split(',') : [nameText];
  const words = wordsOf(parts.find((part) => /\p{Lu}/u.test(part)) ?? '');
  return {
    item,
    names: words.filter(isNoun).map(stem),
    adjectives: words.filter((word) => !isNoun(word) && !CONJUNCTION.test(word)).map(stem),
    purposes: wordsOf(PURPOSE.exec(text)?.[0] ?? '')
      .filter(isNoun)
      .map(stem),
    heading,
    used: false,
    sharesTaken: 0,
    takenUnknown: false,
  };
}

function findInStep(step: { text: string; section?: string }, candidates: Candidate[]) {
  const found = new Map<Candidate, StepIngredient>();
  const partlyUsed = new Set<Candidate>(); // „etwas Mehl“ in this step
  const use = (candidate: Candidate, portion: Portion) => {
    if (portion.kind === 'some') {
      partlyUsed.add(candidate);
      return;
    }
    const used = take(candidate, portion, partlyUsed.has(candidate));
    if (used) found.set(candidate, addUp(found.get(candidate), used));
  };

  const mentions = findMentions(step.text, candidates);
  const headings = new Set(
    mentions
      .filter(({ matches }) => matches.length === 1 && !matches[0].used)
      .map(({ matches }) => matches[0].heading),
  );
  let previous: { end: number; portion: Portion } | undefined;
  for (const { before, end, matches } of mentions) {
    const goesOn = previous && SHARE_GOES_ON.test(before.slice(previous.end));
    const portion = previous && goesOn ? previous.portion : portionFrom(before);
    for (const candidate of choose(matches, before, step, headings)) use(candidate, portion);
    previous = { end, portion };
  }
  for (const candidate of findGroup(step, candidates)) use(candidate, { kind: 'all' });
  for (const candidate of partlyUsed) candidate.takenUnknown = true;

  return candidates.flatMap((candidate) => found.get(candidate) ?? []);
}

/** The names of ingredients in the text, each with the text before it and the lines it could mean. */
function findMentions(text: string, candidates: Candidate[]) {
  return [...text.matchAll(WORD)]
    .filter(([word]) => isNoun(word))
    .map((match) => ({
      before: text.slice(0, match.index),
      end: match.index + match[0].length,
      matches: findByName(match[0], candidates),
    }))
    .filter(({ matches }) => matches.length > 0);
}

/**
 * The lines with this name. If there is none, those where it is the end of a compound („Mehl“ →
 * Weizenmehl), differs only by a neutral ending („Kakao“ → Kakaopulver), or is a part of an egg.
 */
function findByName(word: string, candidates: Candidate[]) {
  const name = stem(word);
  const named = (matches: (candidateName: string) => boolean) =>
    candidates.filter(({ names }) => names.some(matches));

  const exact = named((candidateName) => candidateName === name);
  if (exact.length > 0) return exact;
  if (/^Ei(?:gelb|weiß|er)/.test(word)) return named((candidateName) => candidateName === 'ei');
  if (name.length < 3 && word !== 'Öl') return [];
  const base = withoutNeutralEnding(name);
  return named(
    (candidateName) =>
      candidateName.endsWith(name) ||
      candidateName.endsWith(base) ||
      withoutNeutralEnding(candidateName) === base,
  );
}

/** The lines a name means: all of „beide Mehlsorten“, else the only one left after narrowing. */
function choose(
  matches: Candidate[],
  before: string,
  step: { text: string; section?: string },
  headingsInStep: Set<string>,
) {
  if (BOTH_BEFORE.test(before)) return matches.filter(({ used }) => !used);
  const adjectivesBefore = wordsOf(ADJECTIVES_BEFORE.exec(before)?.[1] ?? '')
    .map(stem)
    .filter((word) => word.length > 3); // not „ein“, which would fit "fein"
  const stepWords = wordsOf(step.text).map(stem);
  const forWhat = step.text.match(/[Ff]ür (?:den|die|das) \p{Lu}[\p{L}-]+/gu)?.join(' ') ?? '';
  // Each one applies only if some of the lines pass it
  const narrowings: ((candidate: Candidate) => boolean)[] = [
    ({ adjectives }) =>
      adjectives.some((own) => adjectivesBefore.some((adjective) => own.endsWith(adjective))),
    ({ purposes }) => purposes.some((purpose) => stepWords.includes(purpose)),
    ({ purposes }) => purposes.length === 0,
    ({ heading }) => namesHeading(step.section ?? '', heading),
    ({ heading }) => namesHeading(forWhat, heading),
    ({ heading }) => headingsInStep.has(heading),
    ({ adjectives }) => adjectives.length === 0,
    // In a recipe with sections, a later one may well use something of its own again
    ({ used }) => step.section === undefined && !used,
  ];
  let left = matches;
  for (const narrowing of narrowings) {
    if (left.length === 1) break;
    const narrowed = left.filter(narrowing);
    if (narrowed.length > 0) left = narrowed;
  }
  return left.length === 1 ? left : [];
}

/** The lines meant by „alle Zutaten“, „alle Teigzutaten“ or „Alles“ that no step has used yet. */
function findGroup(step: { text: string; section?: string }, candidates: Candidate[]) {
  const match = ALL_INGREDIENTS.exec(step.text);
  const startsWithEverything = EVERYTHING.test(step.text) && candidates.every(({ used }) => !used);
  if (!match && !startsWithEverything) return [];
  const groupName = match?.[1] ?? step.section ?? '';
  const inGroup = candidates.filter(({ heading }) => namesHeading(groupName, heading));
  const hasHeadings = candidates.some(({ heading }) => heading !== '');
  // With several groups and none named, it isn't clear which one is meant
  const group = inGroup.length > 0 || hasHeadings ? inGroup : candidates;
  return group.filter(({ used }) => !used);
}

/** Whether the text names the group: „Teig“ or „Hefeteig“ for the heading "Für den Teig". */
function namesHeading(text: string, heading: string) {
  const headingNames = nounStemsOf(heading);
  return nounStemsOf(text).some((name) =>
    headingNames.some((headingName) => name.endsWith(headingName) || headingName.endsWith(name)),
  );
}

function portionFrom(before: string) {
  const percent = PERCENT_BEFORE.exec(before);
  if (percent) return { kind: 'share' as const, share: Number(percent[1]) / 100 };
  const fraction = FRACTION_BEFORE.exec(before);
  if (fraction) return { kind: 'share' as const, share: FRACTIONS[fraction[1].toLowerCase()] };
  if (SOME_BEFORE.test(before) || AMOUNT_BEFORE.test(before)) return { kind: 'some' as const };
  if (REST_BEFORE.test(before)) return { kind: 'rest' as const };
  return { kind: 'all' as const };
}

/**
 * Takes the portion from the ingredient. Nothing to show when an earlier step had it. `partlyHere`:
 * the same step used some of it before, so „das restliche Mehl“ completes it.
 */
function take(candidate: Candidate, portion: Portion, partlyHere: boolean) {
  const { item, used, sharesTaken, takenUnknown } = candidate;
  if (portion.kind === 'all' && used) return undefined;
  candidate.used = true;
  if (portion.kind === 'share') {
    candidate.sharesTaken += portion.share;
    return { item, share: portion.share };
  }
  if (portion.kind === 'all' || (partlyHere && !used && !takenUnknown)) return { item };
  // Without a known part before, how much is left isn't known either
  const restIsKnown = !takenUnknown && sharesTaken > 0 && sharesTaken < 1;
  candidate.sharesTaken = 1;
  return restIsKnown ? { item, share: 1 - sharesTaken, isRest: true } : { item, isRest: true };
}

/** Two uses in one step: „die Hälfte der Butter … die restliche Butter“ is all of it. */
function addUp(first: StepIngredient | undefined, second: StepIngredient) {
  if (!first?.share || !second.share) return second;
  const share = first.share + second.share;
  return share > 0.999 ? { item: second.item } : { item: second.item, share };
}

/** „Zuckersorten“ → the stem of „Zucker“; a name without such an ending stays as it is. */
function withoutNeutralEnding(name: string) {
  return NEUTRAL_ENDING.test(name) ? stem(name.replace(NEUTRAL_ENDING, '')) : name;
}

function wordsOf(text: string) {
  return text.match(WORD) ?? [];
}

function isNoun(word: string) {
  return STARTS_UPPERCASE.test(word);
}

function nounStemsOf(text: string) {
  return wordsOf(text.replace(/-/g, ' '))
    .filter((word) => isNoun(word) && word.length > 3)
    .map(stem);
}

/** A word without its ending and umlauts, so that „Zwiebeln“ finds "Zwiebel" and „Äpfel“ "Apfel". */
function stem(word: string) {
  return word
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 'ss')
    .replace(/(?<=..)(?:ern|ers|em|en|er|es|e|n|s)$/, '');
}
