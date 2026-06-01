export interface SelectorEntry {
  facet: string;
  name: string;
  signature: string;
  selector: `0x${string}`;
}

export interface SelectorDiff {
  add: SelectorEntry[];
  replace: SelectorEntry[];
  remove: SelectorEntry[];
  unchanged: SelectorEntry[];
}

export function diffSelectors(
  previous: SelectorEntry[],
  next: SelectorEntry[],
): SelectorDiff {
  const previousBySelector = new Map(
    previous.map((entry) => [entry.selector, entry]),
  );
  const nextBySelector = new Map(next.map((entry) => [entry.selector, entry]));

  const add: SelectorEntry[] = [];
  const replace: SelectorEntry[] = [];
  const remove: SelectorEntry[] = [];
  const unchanged: SelectorEntry[] = [];

  for (const entry of next) {
    const old = previousBySelector.get(entry.selector);
    if (!old) {
      add.push(entry);
    } else if (old.facet !== entry.facet) {
      replace.push(entry);
    } else {
      unchanged.push(entry);
    }
  }

  for (const entry of previous) {
    if (!nextBySelector.has(entry.selector)) {
      remove.push(entry);
    }
  }

  return { add, replace, remove, unchanged };
}
