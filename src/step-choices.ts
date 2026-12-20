import { step, type Params, type Step } from "./tools";

// Keep intent with each immutable edit, outside exported plans and model data.
// A requested 800px and a suggested default of 800px have identical params.
const choices = new WeakMap<Step, Set<string>>();

export function withChoices(item: Step, fields: string[], ...previous: Step[]) {
  const keys = new Set(fields);
  for (const prior of previous)
    for (const key of choices.get(prior) ?? [])
      if (item.p[key] === prior.p[key]) keys.add(key);
  choices.set(item, keys);
  return item;
}

export function requestedStep(id: string, params: Params) {
  return withChoices(step(id, params), Object.keys(params));
}

export function chosen(item: Step, key: string, fallback = false) {
  return choices.get(item)?.has(key) ?? fallback;
}
