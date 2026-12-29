import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { file, glob } from 'astro/loaders';

const linkSet = z
  .object({
    repo: z.url().optional(),
    paper: z.url().optional(),
    demo: z.url().optional(),
    doi: z.url().optional(),
  })
  .default({});

const site = defineCollection({
  loader: file('./src/data/site.yaml'),
  schema: z.object({
    name: z.string(),
    initials: z.string(),
    title: z.string(),
    description: z.string(),
    url: z.url(),
    location: z.string(),
    availability: z.string(),
    tagline: z.string(),
    focus: z.array(z.string()),
    socials: z.object({
      github: z.url(),
      linkedin: z.url(),
    }),
    resume: z.string().optional().default(''),
    /** What starts the music: only its key in the header, or the first click anywhere. */
    music: z.enum(['key', 'click']).default('key'),
  }),
});

const resume = defineCollection({
  loader: file('./src/data/resume.yaml'),
  schema: z.object({
    education: z.array(
      z.object({
        degree: z.string(),
        field: z.string(),
        school: z.string(),
        location: z.string(),
        start: z.string(),
        end: z.string().optional(),
        current: z.boolean().default(false),
      }),
    ),
    certificates: z.array(z.string()),
    skills: z.array(z.object({ group: z.string(), items: z.array(z.string()) })),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    draft: z.boolean().default(false),
    verified: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    year: z.number().int(),
    kind: z.enum(['research', 'group', 'independent', 'coursework', 'project']),
    status: z.enum(['completed', 'in-progress']).default('completed'),
    role: z.string().optional(),
    team: z.string().optional(),
    tags: z.array(z.string()).default([]),
    links: linkSet,
    deployed: z.boolean().default(false),
    internal: z.boolean().default(false),
    featured: z.boolean().default(false),
    /**
     * Screenshots, in the order the project page shows them. Each is made by `npm run shots`:
     * public/images/projects/<id>/<name>.{avif,webp} at 1280 × 720 and <name>-s.{avif,webp}
     * at 640 × 360.
     */
    shots: z
      .array(z.object({ name: z.string().regex(/^[a-z0-9-]+$/), alt: z.string(), caption: z.string() }))
      .default([]),
    /**
     * The project then leads the home page: the first of these shots as a wide strip beside
     * the poster, the others small under it. `at` is where the strip is cut, as in CSS
     * object-position. Not the project page's first shot, so the two screens differ.
     */
    home: z
      .object({ shots: z.array(z.string()).min(1).max(4), at: z.string().default('50% 50%') })
      .optional(),
    /** A video on YouTube. Nothing comes from YouTube until the visitor presses play. */
    video: z
      .object({
        youtube: z.string().regex(/^[\w-]{11}$/, 'the 11-character video id, not the whole link'),
        title: z.string(),
        /** The shot shown before it plays; it is left out of the gallery. Defaults to the second
         *  shot, or the third when the second is the home card's big picture. */
        cover: z.string().optional(),
      })
      .optional(),
    order: z.number().default(99),
    draft: z.boolean().default(false),
    verified: z.boolean().default(false),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/research' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    year: z.number().int(),
    authors: z.array(z.string()).default([]),
    venue: z.string().optional(),
    status: z.enum(['published', 'under-review', 'preprint', 'in-progress']).default('in-progress'),
    tags: z.array(z.string()).default([]),
    links: linkSet,
    featured: z.boolean().default(false),
    order: z.number().default(99),
    draft: z.boolean().default(false),
    verified: z.boolean().default(false),
  }),
});

const experience = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/experience' }),
  schema: z.object({
    role: z.string(),
    org: z.string(),
    location: z.string().optional(),
    start: z.string(),
    end: z.string().optional(),
    current: z.boolean().default(false),
    summary: z.string().optional(),
    bullets: z.array(z.string()).default([]),
    order: z.number().default(99),
    draft: z.boolean().default(false),
    verified: z.boolean().default(false),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    category: z.enum(['life', 'course', 'project']),
    draft: z.boolean().default(false),
  }),
});

export const collections = { site, resume, pages, projects, research, experience, blog };
