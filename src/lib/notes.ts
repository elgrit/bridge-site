import { getCollection, type CollectionEntry } from 'astro:content';

export type NoteEntry = CollectionEntry<'notes'>;

export const NOTE_KINDS = ['Activity & Thoughts', 'Technique'] as const;

/** Key used in URLs and data attributes for a kind, e.g. "activity-thoughts". */
export function kindKey(kind: string): string {
  return kind
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Finer label shown next to the kind, if any. */
export function noteLabel(e: NoteEntry): string | undefined {
  return e.data.category ?? e.data.topic;
}

/** Published notes & articles, newest first; undated entries last (then by title). */
export async function getNotes(): Promise<NoteEntry[]> {
  const entries = (await getCollection('notes')).filter((e) => !e.data.draft);
  return entries.sort((a, b) => {
    const da = a.data.date?.valueOf();
    const db = b.data.date?.valueOf();
    if (da !== undefined && db !== undefined && da !== db) return db - da;
    if (da !== undefined && db === undefined) return -1;
    if (da === undefined && db !== undefined) return 1;
    return a.data.title.localeCompare(b.data.title);
  });
}
