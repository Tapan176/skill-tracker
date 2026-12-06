import Link from "next/link";
import { notFound } from "next/navigation";
import { getRoadmap, loadContent, renderMarkdown, type Roadmap } from "@/lib/content";
import { ProgressBar, StatusDot } from "@/components/progress";

export const dynamicParams = false;

export function generateStaticParams() {
  const { roadmaps } = loadContent();
  // Static export needs at least one param; a placeholder 404s cleanly when there is no content.
  return roadmaps.length ? roadmaps.map((r) => ({ roadmap: r.slug })) : [{ roadmap: "_empty" }];
}

export async function generateMetadata({ params }: { params: Promise<{ roadmap: string }> }) {
  const r = getRoadmap((await params).roadmap);
  return { title: r?.meta.title ?? "Not found" };
}

function Branch({ r, slug }: { r: Roadmap; slug: string }) {
  const t = r.topics.get(slug)!;
  return (
    <li>
      <Link href={`/${r.slug}/${slug}/`} className={t.meta.draft ? "chip draft" : "chip"} title={t.meta.draft ? "Planned, not written yet" : t.meta.summary}>
        <StatusDot id={`${r.slug}/${slug}`} />
        {t.meta.title}
      </Link>
      {t.children.length > 0 && (
        <ul className="chips">
          {t.children.map((c) => (
            <Branch key={c} r={r} slug={c} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default async function RoadmapPage({ params }: { params: Promise<{ roadmap: string }> }) {
  const r = getRoadmap((await params).roadmap);
  if (!r) notFound();
  const intro = r.intro ? await renderMarkdown(r.intro, r.slug) : "";
  return (
    <div className="container">
      <header className="roadmap-head">
        <h1>{r.meta.title}</h1>
        <p className="lead">{r.meta.description}</p>
        <ProgressBar ids={[...r.topics.values()].filter((t) => !t.meta.draft).map((t) => `${r.slug}/${t.slug}`)} />
        <p className="muted small">
          {[...r.topics.values()].filter((t) => !t.meta.draft).length} written · {[...r.topics.values()].filter((t) => t.meta.draft).length} planned
          (dashed). Open a planned topic to get a one-click AI prompt for it.
        </p>
        {intro && <div className="prose" dangerouslySetInnerHTML={{ __html: intro }} />}
      </header>
      <ol className="path">
        {r.roots.map((s, i) => {
          const t = r.topics.get(s)!;
          return (
            <li key={s} className="station">
              <span className="station-num" aria-hidden>{i + 1}</span>
              <div className="station-body">
                <Link href={`/${r.slug}/${s}/`} className={t.meta.draft ? "station-title draft" : "station-title"}>
                  <StatusDot id={`${r.slug}/${s}`} />
                  {t.meta.title}
                </Link>
                <p>{t.meta.summary}</p>
                {t.children.length > 0 && (
                  <ul className="chips">
                    {t.children.map((c) => (
                      <Branch key={c} r={r} slug={c} />
                    ))}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
