import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    author: z.string().default('Cak IP'),
    tags: z.array(z.string()).default([]),
    accent: z.enum(['clay', 'sage']).default('clay'),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
