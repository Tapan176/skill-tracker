import fs from "node:fs";
import path from "node:path";
import type { Roadmap, Topic } from "./content";

let spec: string | null = null;

/** The paste-into-any-AI part of CONTENT_SPEC.md (everything after the first `---` line). */
function specBody(): string {
  if (spec === null) {
    const raw = fs.readFileSync(path.join(process.cwd(), "CONTENT_SPEC.md"), "utf8");
    const i = raw.indexOf("\n---\n");
    spec = (i >= 0 ? raw.slice(i + 5) : raw).replace(/## My request\s*$/, "").trim();
  }
  return spec;
}

/** A ready-to-paste prompt that asks any AI to write this planned topic. */
export function topicPrompt(r: Roadmap, t: Topic): string {
  const parent = t.meta.parent ? r.topics.get(t.meta.parent) : undefined;
  const siblings = [...r.topics.values()]
    .filter((x) => x.slug !== t.slug)
    .map((x) => `${x.slug} (${x.meta.title})`)
    .join(", ");
  return `${specBody()}

## My request

Write the topic file **content/${r.slug}/${t.slug}.md** for my "${r.meta.title}" roadmap.

- title: "${t.meta.title}"
- summary (you may refine it): ${t.meta.summary}
- parent: ${t.meta.parent ?? "null"}${parent ? ` (${parent.meta.title})` : ""}
- order: ${t.meta.order}
- level: ${t.meta.level}
- tags: [${t.meta.tags.join(", ")}]
- Do not include a \`draft\` field.

Go deep: detailed explanations, multiple realistic examples with expected output, and the trade-offs a practitioner needs to know. Output exactly one file.

Other topics in this roadmap you can link with [[slug]]: ${siblings}`;
}
