import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeHighlight from "rehype-highlight";
import rehypeStringify from "rehype-stringify";
import { CHART_BLOCK_RE, renderChart } from "./chart";
import { REQUIRED_SECTIONS, SWAPPABLE_SECTIONS, roadmapSchema, slug as slugSchema, topicSchema, type RoadmapMeta, type TopicMeta } from "./schema";

export const CONTENT_DIR = path.join(process.cwd(), "content");
const ROADMAP_FILE = "roadmap.md";

export interface Question {
  q: string;
  answer: string; // markdown
}

export interface Topic {
  slug: string;
  roadmap: string;
  file: string;
  meta: TopicMeta;
  body: string;
  questions: Question[];
  children: string[];
}

export interface Roadmap {
  slug: string;
  meta: RoadmapMeta;
  intro: string;
  topics: Map<string, Topic>;
  roots: string[];
}

export interface LoadResult {
  roadmaps: Roadmap[];
  errors: string[];
  warnings: string[];
}

const DETAILS_RE = /<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g;
const FORBIDDEN_HTML_RE = /<\s*(script|iframe|style|object|embed)\b/i;
export const WIKILINK_RE = /\[\[([a-z0-9-]+)(?:\/([a-z0-9-]+))?(?:\|([^\]]+))?\]\]/g;


/** Strip fenced code blocks and inline code so wiki links inside code are left alone. */
const CODE_RE = /(^|\n)(```|~~~)[\s\S]*?\n\2[^\n]*|`[^`\n]*`/g;
function outsideCode(md: string, fn: (text: string) => string): string {
  let out = "";
  let last = 0;
  for (const m of md.matchAll(CODE_RE)) {
    out += fn(md.slice(last, m.index)) + m[0];
    last = m.index! + m[0].length;
  }
  return out + fn(md.slice(last));
}

function h2s(body: string): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of body.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (!inFence) {
      const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
      if (m) out.push(m[1].trim());
    }
  }
  return out;
}

function sectionText(body: string, heading: string): string {
  const lines = body.split("\n");
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`).test(l));
  if (start < 0) return "";
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^##\s+/.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n");
}

function fmtZod(file: string, err: { issues: { path: PropertyKey[]; message: string }[] }): string[] {
  return err.issues.map((i) => `${file}: frontmatter "${i.path.join(".") || "(root)"}": ${i.message}`);
}

let cache: LoadResult | null = null;

export function loadContent(): LoadResult {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const errors: string[] = [];
  const warnings: string[] = [];
  const roadmaps: Roadmap[] = [];

  const dirs = fs.existsSync(CONTENT_DIR)
    ? fs.readdirSync(CONTENT_DIR, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("_") && !d.name.startsWith("."))
    : [];

  for (const dir of dirs) {
    const rSlug = dir.name;
    const rDir = path.join(CONTENT_DIR, rSlug);
    const rel = (f: string) => path.posix.join("content", rSlug, f);
    if (!slugSchema.safeParse(rSlug).success) {
      errors.push(`content/${rSlug}: folder name must be kebab-case`);
      continue;
    }
    const rFile = path.join(rDir, ROADMAP_FILE);
    if (!fs.existsSync(rFile)) {
      errors.push(`content/${rSlug}: missing ${ROADMAP_FILE} (title + description for the roadmap)`);
      continue;
    }
    const rParsed = matter(fs.readFileSync(rFile, "utf8"));
    const rMeta = roadmapSchema.safeParse(rParsed.data);
    if (!rMeta.success) {
      errors.push(...fmtZod(rel(ROADMAP_FILE), rMeta.error));
      continue;
    }

    const topics = new Map<string, Topic>();
    const files = fs.readdirSync(rDir).filter((f) => f.endsWith(".md") && f !== ROADMAP_FILE);
    for (const f of files) {
      const tSlug = f.replace(/\.md$/, "");
      const file = rel(f);
      if (!slugSchema.safeParse(tSlug).success) {
        errors.push(`${file}: file name must be kebab-case`);
        continue;
      }
      let parsed: matter.GrayMatterFile<string>;
      try {
        parsed = matter(fs.readFileSync(path.join(rDir, f), "utf8"));
      } catch (e) {
        errors.push(`${file}: invalid frontmatter YAML: ${(e as Error).message.split("\n")[0]}`);
        continue;
      }
      const meta = topicSchema.safeParse(parsed.data);
      if (!meta.success) {
        errors.push(...fmtZod(file, meta.error));
        continue;
      }
      const body = parsed.content.trim();
      if (FORBIDDEN_HTML_RE.test(body)) errors.push(`${file}: <script>, <iframe>, <style>, <object> and <embed> are not allowed`);

      let chartNo = 0;
      for (const m of body.matchAll(CHART_BLOCK_RE)) {
        chartNo++;
        try {
          renderChart(m[1]);
        } catch (e) {
          errors.push(`${file}: chart ${chartNo}: ${(e as Error).message}`);
        }
      }

      const heads = h2s(body);
      const missing = meta.data.draft ? [] : REQUIRED_SECTIONS.filter((s) => !heads.includes(s));
      if (missing.length) errors.push(`${file}: missing section(s): ${missing.map((m) => `"## ${m}"`).join(", ")}`);
      else {
        const [a, b] = SWAPPABLE_SECTIONS;
        const order = heads.indexOf(b) < heads.indexOf(a) ? REQUIRED_SECTIONS.map((s) => (s === a ? b : s === b ? a : s)) : REQUIRED_SECTIONS;
        const idx = order.map((s) => heads.indexOf(s));
        if (idx.some((v, i) => i > 0 && v < idx[i - 1])) warnings.push(`${file}: sections are out of the standard order`);
      }

      const questions: Question[] = [];
      for (const m of sectionText(body, "Revision questions").matchAll(DETAILS_RE)) {
        questions.push({ q: m[1].trim(), answer: m[2].trim() });
      }
      if (!meta.data.draft && questions.length === 0)
        warnings.push(`${file}: "Revision questions" has no <details><summary> items, so revise mode will skip it`);

      topics.set(tSlug, { slug: tSlug, roadmap: rSlug, file, meta: meta.data, body, questions, children: [] });
    }

    // Tree: parents must exist and not form cycles.
    const roots: string[] = [];
    for (const t of topics.values()) {
      const p = t.meta.parent;
      if (p === null) roots.push(t.slug);
      else if (!topics.has(p)) {
        errors.push(`${t.file}: parent "${p}" does not exist in content/${rSlug}/`);
        roots.push(t.slug);
      } else topics.get(p)!.children.push(t.slug);
    }
    for (const t of topics.values()) {
      const seen = new Set<string>();
      let cur: string | null = t.slug;
      while (cur) {
        if (seen.has(cur)) {
          errors.push(`${t.file}: parent chain forms a cycle (${[...seen].join(" -> ")})`);
          break;
        }
        seen.add(cur);
        cur = topics.get(cur)?.meta.parent ?? null;
      }
    }
    const byOrder = (a: string, b: string) => {
      const ta = topics.get(a)!, tb = topics.get(b)!;
      return ta.meta.order - tb.meta.order || ta.meta.title.localeCompare(tb.meta.title);
    };
    roots.sort(byOrder);
    for (const t of topics.values()) t.children.sort(byOrder);

    roadmaps.push({ slug: rSlug, meta: rMeta.data, intro: rParsed.content.trim(), topics, roots });
  }

  // Wiki links must point at real topics.
  for (const r of roadmaps) {
    for (const t of r.topics.values()) {
      for (const m of t.body.replace(CODE_RE, "\n").matchAll(WIKILINK_RE)) {
        const [rs, ts] = m[2] ? [m[1], m[2]] : [r.slug, m[1]];
        const target = roadmaps.find((x) => x.slug === rs)?.topics.get(ts);
        if (!target) warnings.push(`${t.file}: [[${m[2] ? `${m[1]}/${m[2]}` : m[1]}]] points to a topic that does not exist yet`);
      }
    }
  }

  roadmaps.sort((a, b) => a.meta.order - b.meta.order || a.meta.title.localeCompare(b.meta.title));
  cache = { roadmaps, errors, warnings };
  return cache;
}

export function getRoadmap(slug: string): Roadmap | undefined {
  return loadContent().roadmaps.find((r) => r.slug === slug);
}

/** Depth-first order of a roadmap's topics, used for prev/next navigation. */
export function flatten(r: Roadmap): Topic[] {
  const out: Topic[] = [];
  const walk = (s: string) => {
    const t = r.topics.get(s)!;
    out.push(t);
    t.children.forEach(walk);
  };
  r.roots.forEach(walk);
  return out;
}

export function breadcrumbs(r: Roadmap, t: Topic): Topic[] {
  const out: Topic[] = [];
  let cur = t.meta.parent ? r.topics.get(t.meta.parent) : undefined;
  while (cur && out.length < 50) {
    out.unshift(cur);
    cur = cur.meta.parent ? r.topics.get(cur.meta.parent) : undefined;
  }
  return out;
}

function resolveWikiLinks(md: string, currentRoadmap: string): string {
  const { roadmaps } = loadContent();
  return outsideCode(md, (text) => text.replace(WIKILINK_RE, (_all, a: string, b: string | undefined, label: string | undefined) => {
    const [rs, ts] = b ? [a, b] : [currentRoadmap, a];
    const target = roadmaps.find((x) => x.slug === rs)?.topics.get(ts);
    if (!target) return `<span class="missing-link" title="Not written yet">${label ?? ts}</span>`;
    return `[${label ?? target.meta.title}](/${rs}/${ts}/)`;
  }));
}

type HNode = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: HNode[] };

/** Replaces <pre><code class="language-chart"> blocks with the rendered SVG chart (see lib/chart.ts). */
function rehypeCharts() {
  const text = (n: HNode): string => (n.type === "text" ? (n.value ?? "") : (n.children ?? []).map(text).join(""));
  const walk = (node: HNode) => {
    node.children?.forEach((child, i) => {
      const code = child.tagName === "pre" ? child.children?.find((c) => c.tagName === "code") : undefined;
      const cls = code?.properties?.className;
      if (code && Array.isArray(cls) && cls.includes("language-chart")) {
        node.children![i] = { type: "raw", value: renderChart(text(code).replace(/\n$/, "")) };
      } else walk(child);
    });
  };
  return (tree: HNode) => walk(tree);
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeCharts)
  .use(rehypeRaw)
  .use(rehypeSlug)
  .use(rehypeAutolinkHeadings, { behavior: "wrap" })
  .use(rehypeHighlight, { detect: false, ignoreMissing: true } as never)
  .use(rehypeStringify);

export async function renderMarkdown(md: string, roadmap: string): Promise<string> {
  return String(await processor.process(resolveWikiLinks(md, roadmap)));
}

export function headings(md: string): { id: string; text: string }[] {
  return h2s(md).map((text) => ({
    text,
    id: text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-"),
  }));
}
