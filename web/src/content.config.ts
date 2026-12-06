import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const lessons = defineCollection({
  loader: glob({ pattern: '*.md', base: 'src/content/lessons' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    order: z.number().int().positive(),
    minutes: z.number().int().positive(),
    concepts: z.array(z.string()),
    testedOn: z.string(),
    updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});
export const collections = { lessons };
