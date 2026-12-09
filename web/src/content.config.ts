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
    // Check-yourself quiz: one right answer and exactly three plausible wrong ones.
    quiz: z
      .array(
        z.object({
          question: z.string(),
          answer: z.string(),
          wrong: z.array(z.string()).length(3),
          explanation: z.string(),
        }),
      )
      .min(1),
    updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});
export const collections = { lessons };
