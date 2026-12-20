import { getCollection, type CollectionEntry } from 'astro:content';

export type CompetitionEntry = CollectionEntry<'competition'>;

export interface CompetitionCategory {
  name: string;
  entries: CompetitionEntry[];
}

/** All published Agreement in Competition guides, sorted by order then title. */
export async function getCompetitionGuides(): Promise<CompetitionEntry[]> {
  const entries = (await getCollection('competition')).filter((e) => !e.data.draft);
  return entries.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/** Published guides grouped by category. Categories appear in the order of their lowest-ordered guide. */
export async function getCompetitionCategories(): Promise<CompetitionCategory[]> {
  const guides = await getCompetitionGuides();
  const cats: CompetitionCategory[] = [];
  for (const g of guides) {
    let c = cats.find((x) => x.name === g.data.category);
    if (!c) {
      c = { name: g.data.category, entries: [] };
      cats.push(c);
    }
    c.entries.push(g);
  }
  return cats;
}
