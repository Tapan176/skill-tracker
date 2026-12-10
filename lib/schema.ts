import { z } from "zod";

/** Slug: lowercase letters, digits and hyphens. Used for file names and URLs. */
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be kebab-case: lowercase letters, digits, hyphens");

export const roadmapSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  order: z.number().int().default(100),
});

export const topicSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1).max(300),
  parent: slug.nullable().default(null),
  order: z.number().int().default(100),
  level: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  tags: z.array(z.string()).default([]),
  updated: z.coerce
    .date()
    .transform((d) => d.toISOString().slice(0, 10))
    .optional(),
  sources: z.array(z.string()).default([]),
  /** Planned topic: listed in the tree with a one-click AI prompt, body not written yet. */
  draft: z.boolean().default(false),
});

/**
 * H2 sections every topic body must contain, in this order. Keep in sync with CONTENT_SPEC.md.
 * "Explained simply" comes before "Core idea" so a beginner gets the intuition before the reference
 * material; older topics with the two swapped are still accepted (see SWAPPABLE_SECTIONS).
 */
export const REQUIRED_SECTIONS = [
  "TL;DR",
  "Explained simply",
  "Core idea",
  "Example",
  "Pitfalls",
  "Revision questions",
  "Related",
] as const;

/** Pair of sections that may appear in either order (legacy topics put "Core idea" first). */
export const SWAPPABLE_SECTIONS = ["Explained simply", "Core idea"] as const;

export type RoadmapMeta = z.infer<typeof roadmapSchema>;
export type TopicMeta = z.infer<typeof topicSchema>;
