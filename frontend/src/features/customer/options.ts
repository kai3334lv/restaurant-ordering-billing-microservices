/** The rules for choosing a dish's options. The backend checks them again when pricing. */
import type { MenuItem } from '../../lib/api/schemas';

type Group = MenuItem['optionGroups'][number];

/** The chosen option IDs, by group ID. */
export type Choices = Record<string, string[]>;

export const isChosen = (choices: Choices, groupId: string, optionId: string) =>
  choices[groupId]?.includes(optionId) ?? false;

/** A tap on an option. "Choose one" replaces the choice; otherwise it ticks or unticks. */
export function toggle(choices: Choices, group: Group, optionId: string): Choices {
  const chosen = choices[group.id] ?? [];
  if (group.minSelect === 1 && group.maxSelect === 1) return { ...choices, [group.id]: [optionId] };
  if (chosen.includes(optionId)) {
    return { ...choices, [group.id]: chosen.filter((id) => id !== optionId) };
  }
  if (chosen.length >= group.maxSelect) return choices;
  return { ...choices, [group.id]: [...chosen, optionId] };
}

/** What still has to be chosen, by group ID. */
export function problems(item: MenuItem, choices: Choices): Record<string, string> {
  return Object.fromEntries(
    item.optionGroups
      .filter((group) => (choices[group.id]?.length ?? 0) < group.minSelect)
      .map((group) => [
        group.id,
        group.minSelect === 1
          ? `Choose a ${group.name.toLocaleLowerCase()}.`
          : `Choose at least ${group.minSelect} for ${group.name.toLocaleLowerCase()}.`,
      ]),
  );
}

/** In menu order, so that the same choices always look the same. */
export const chosenIds = (item: MenuItem, choices: Choices): string[] =>
  item.optionGroups.flatMap((group) =>
    group.options.filter((option) => isChosen(choices, group.id, option.id)).map(({ id }) => id),
  );
