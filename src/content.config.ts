import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Shared optional fields. Set "draft: true" in a file's frontmatter to hide it from the built site.
const base = {
  title: z.string(),
  description: z.string().optional(),
  draft: z.boolean().default(false),
};

const thoughts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/thoughts' }),
  schema: z.object({
    ...base,
    date: z.coerce.date(),
    category: z.string().default('Thoughts'), // e.g. Session Recap, Interesting Hand, Thoughts
    tags: z.array(z.string()).default([]),
  }),
});

const bidding = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/bidding' }),
  schema: z.object({
    ...base,
    order: z.number().default(99), // controls order in the Bidding System menu/list
  }),
});

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    ...base,
    topic: z.string().default('General'), // e.g. Declarer Play, Defense & Carding, Table Judgment
    date: z.coerce.date().optional(),
    order: z.number().default(99),
  }),
});

const agreements = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/agreements' }),
  schema: z.object({
    ...base,
    partner: z.string().optional(),
    updated: z.coerce.date().optional(),
    order: z.number().default(99),
  }),
});

export const collections = { thoughts, bidding, articles, agreements };
