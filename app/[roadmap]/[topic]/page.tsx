import Link from "next/link";
import { notFound } from "next/navigation";
import { breadcrumbs, flatten, getRoadmap, headings, loadContent, renderMarkdown } from "@/lib/content";
import { Tree } from "@/components/Tree";
import { StatusButtons } from "@/components/progress";
import { CopyPrompt } from "@/components/CopyPrompt";
import { Mermaid } from "@/components/Mermaid";
import { topicPrompt } from "@/lib/prompt";
import { editUrl } from "@/lib/site";
import "../../charts.css";

export const dynamicParams = false;

export function generateStaticParams() {
  const params = loadContent().roadmaps.flatMap((r) => [...r.topics.keys()].map((topic) => ({ roadmap: r.slug, topic })));
  return params.length ? params : [{ roadmap: "_empty", topic: "_empty" }];
}

type P = { params: Promise<{ roadmap: string; topic: string }> };

export async function generateMetadata({ params }: P) {
  const { roadmap, topic } = await params;
  const t = getRoadmap(roadmap)?.topics.get(topic);
  return { title: t?.meta.title ?? "Not found", description: t?.meta.summary };
}

export default async function TopicPage({ params }: P) {
  const { roadmap, topic } = await params;
  const r = getRoadmap(roadmap);
  const t = r?.topics.get(topic);
  if (!r || !t) notFound();

  const html = await renderMarkdown(t.body, r.slug);
  const order = flatten(r);
  const i = order.findIndex((x) => x.slug === t.slug);
  const prev = order[i - 1];
  const next = order[i + 1];
  const crumbs = breadcrumbs(r, t);

  return (
    <div className="topic-layout">
      <aside className="sidebar">
        <Tree r={r} current={t.slug} />
      </aside>
      <article className="topic" {...(t.meta.draft ? {} : { "data-pagefind-body": "" })}>
        <nav className="crumbs" aria-label="Breadcrumb" data-pagefind-ignore>
          <Link href={`/${r.slug}/`}>{r.meta.title}</Link>
          {crumbs.map((c) => (
            <span key={c.slug}>
              {" / "}
              <Link href={`/${r.slug}/${c.slug}/`}>{c.meta.title}</Link>
            </span>
          ))}
        </nav>
        <h1 data-pagefind-meta="title">{t.meta.title}</h1>
        <p className="lead">{t.meta.summary}</p>
        <span hidden data-pagefind-filter="roadmap">{r.meta.title}</span>
        <div className="meta-row" data-pagefind-ignore>
          <span className={`level l-${t.meta.level}`}>{t.meta.level}</span>
          {t.meta.draft && <span className="tag draft-tag">planned</span>}
          {t.meta.tags.map((tag) => (
            <span key={tag} className="tag">#{tag}</span>
          ))}
          {t.meta.updated && <span className="muted">updated {t.meta.updated}</span>}
        </div>
        {t.meta.draft ? (
          <CopyPrompt prompt={topicPrompt(r, t)} editHref={editUrl(t.file)} />
        ) : (
          <>
            <div data-pagefind-ignore>
              <StatusButtons id={`${r.slug}/${t.slug}`} />
            </div>
            <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
            <Mermaid />
          </>
        )}
        {t.meta.sources.length > 0 && (
          <section className="sources" data-pagefind-ignore>
            <h2>Sources</h2>
            <ul>
              {t.meta.sources.map((s) => (
                <li key={s}>{/^https?:\/\//.test(s) ? <a href={s} target="_blank" rel="noreferrer">{s}</a> : s}</li>
              ))}
            </ul>
          </section>
        )}
        <p className="edit-link" data-pagefind-ignore>
          <a href={editUrl(t.file)} target="_blank" rel="noreferrer">Edit this topic on GitHub</a>
        </p>
        <nav className="pager" data-pagefind-ignore>
          {prev ? <Link href={`/${r.slug}/${prev.slug}/`}>← {prev.meta.title}</Link> : <span />}
          {next ? <Link href={`/${r.slug}/${next.slug}/`}>{next.meta.title} →</Link> : <span />}
        </nav>
      </article>
      <aside className="toc" data-pagefind-ignore hidden={t.meta.draft}>
        <strong>On this page</strong>
        <ul>
          {(t.meta.draft ? [] : headings(t.body)).map((h) => (
            <li key={h.id}>
              <a href={`#${h.id}`}>{h.text}</a>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
