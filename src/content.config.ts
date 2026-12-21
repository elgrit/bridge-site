import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Shared optional fields. Set "draft: true" in a file's frontmatter to hide it from the built site.
const base = {
  title: z.string(),
  description: z.string().optional(),
  draft: z.boolean().default(false),
};

export const NOTE_KINDS = ['Activity & Thoughts', 'Technique'] as const;

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    ...base,
    kind: z.enum(NOTE_KINDS).default('Activity & Thoughts'), // which filter tab the entry appears under on /notes/
    category: z.string().optional(), // optional finer label, e.g. Session Recap, Interesting Hand
    topic: z.string().optional(), // optional finer label, e.g. Declarer Play, Defense & Carding
    date: z.coerce.date().optional(), // used for newest-first ordering; undated entries come last
    tags: z.array(z.string()).default([]),
  }),
});

const bidding = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/bidding' }),
  schema: z.object({
    ...base,
    order: z.number().default(99), // sections: order within the system; index.md: order of the system on /bidding/
    // Fields below are used by a system's index.md:
    summary: z.string().optional(), // short summary shown on the Bidding Systems index
    partners: z.union([z.string(), z.array(z.string())]).optional(), // partner(s) this system is played with
    pdf: z.string().optional(), // optional PDF download shown on the system page, e.g. "/pdfs/transfer-walsh.pdf"
  }),
});

const competition = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/competition' }),
  schema: z.object({
    ...base,
    category: z.string().default('General'), // groups guides on /competition/, e.g. "Doubles & Redoubles"
    order: z.number().default(99), // order of categories and of guides within a category, and for prev/next
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { notes, bidding, competition };
