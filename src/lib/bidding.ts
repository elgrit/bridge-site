import { getCollection, type CollectionEntry } from 'astro:content';

export type BiddingEntry = CollectionEntry<'bidding'>;

export interface BiddingSection {
  slug: string;
  href: string;
  entry: BiddingEntry;
}

export interface BiddingSystem {
  slug: string;
  href: string;
  name: string;
  summary?: string;
  partners?: string;
  pdf?: string;
  order: number;
  /** The system's index.md, if present and not a draft. */
  overview?: BiddingEntry;
  sections: BiddingSection[];
}

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function partnersText(p?: string | string[]): string | undefined {
  if (!p) return undefined;
  const s = Array.isArray(p) ? p.join(', ') : p;
  return s.trim() || undefined;
}

/**
 * Group every Markdown file under src/content/bidding/<system>/<file>.md by system folder.
 * - <system>/index.md is the system overview.
 * - Any other file in the folder is a section.
 * - A draft index.md hides the whole system; a draft section is hidden on its own.
 * - Files placed directly in src/content/bidding/ (not in a system folder) are ignored.
 */
export async function getBiddingSystems(): Promise<BiddingSystem[]> {
  const entries = await getCollection('bidding');
  const groups = new Map<string, { index?: BiddingEntry; sections: { slug: string; entry: BiddingEntry }[] }>();

  for (const entry of entries) {
    // Astro's glob loader gives "<system>/index.md" the id "<system>", and other files "<system>/<file>".
    const parts = entry.id.split('/');
    const isIndexFile = /(^|\/)index\.mdx?$/.test(entry.filePath ?? '');
    if (parts.length === 1 && isIndexFile) {
      const g = groups.get(parts[0]) ?? { sections: [] };
      g.index = entry;
      groups.set(parts[0], g);
      continue;
    }
    if (parts.length < 2) continue; // stray top-level file, ignored
    const [system, ...rest] = parts;
    const file = rest.join('/');
    const g = groups.get(system) ?? { sections: [] };
    if (file === 'index') g.index = entry;
    else g.sections.push({ slug: file, entry });
    groups.set(system, g);
  }

  const systems: BiddingSystem[] = [];
  for (const [slug, g] of groups) {
    if (g.index?.data.draft) continue;
    const href = `/bidding/${slug}/`;
    const sections = g.sections
      .filter((s) => !s.entry.data.draft)
      .sort(
        (a, b) =>
          a.entry.data.order - b.entry.data.order ||
          a.entry.data.title.localeCompare(b.entry.data.title),
      )
      .map((s) => ({ ...s, href: `${href}${s.slug}/` }));
    systems.push({
      slug,
      href,
      name: g.index?.data.title ?? titleFromSlug(slug),
      summary: g.index?.data.summary ?? g.index?.data.description,
      partners: partnersText(g.index?.data.partners),
      pdf: g.index?.data.pdf,
      order: g.index?.data.order ?? 99,
      overview: g.index,
      sections,
    });
  }

  return systems.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}
