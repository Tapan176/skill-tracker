import Link from "next/link";
import type { Roadmap } from "@/lib/content";
import { StatusDot } from "./progress";

function Node({ r, slug, current }: { r: Roadmap; slug: string; current?: string }) {
  const t = r.topics.get(slug)!;
  return (
    <li>
      <Link href={`/${r.slug}/${slug}/`} className={[slug === current && "active", t.meta.draft && "draft"].filter(Boolean).join(" ") || undefined} aria-current={slug === current ? "page" : undefined}>
        <StatusDot id={`${r.slug}/${slug}`} />
        {t.meta.title}
      </Link>
      {t.children.length > 0 && (
        <ul>
          {t.children.map((c) => (
            <Node key={c} r={r} slug={c} current={current} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function Tree({ r, current }: { r: Roadmap; current?: string }) {
  return (
    <nav className="tree" aria-label={`${r.meta.title} topics`}>
      <Link href={`/${r.slug}/`} className="tree-title">
        {r.meta.title}
      </Link>
      <ul>
        {r.roots.map((s) => (
          <Node key={s} r={r} slug={s} current={current} />
        ))}
      </ul>
    </nav>
  );
}
