import Link from "next/link";
import { loadContent } from "@/lib/content";
import { ProgressBar } from "@/components/progress";
import { AppPanel } from "@/components/pwa";
import { ContinueReading } from "@/components/reading";

export default function Home() {
  const { roadmaps } = loadContent();
  const total = roadmaps.reduce((n, r) => n + [...r.topics.values()].filter((t) => !t.meta.draft).length, 0);
  return (
    <div className="container">
      <section className="hero">
        <h1>What are we learning today?</h1>
        <p>
          {roadmaps.length} roadmap{roadmaps.length === 1 ? "" : "s"}, {total} topic{total === 1 ? "" : "s"}. Press{" "}
          <Link href="/search/">Search</Link> to find anything, or <Link href="/revise/">Revise</Link> to drill questions.
        </p>
      </section>
      <ContinueReading />
      {roadmaps.length === 0 ? (
        <p className="empty">No content yet. Add a folder under <code>content/</code>, see CONTENT_SPEC.md.</p>
      ) : (
        <div className="cards">
          {roadmaps.map((r) => (
            <Link key={r.slug} href={`/${r.slug}/`} className="card">
              <h2>{r.meta.title}</h2>
              <p>{r.meta.description}</p>
              <ProgressBar ids={[...r.topics.values()].filter((t) => !t.meta.draft).map((t) => `${r.slug}/${t.slug}`)} />
            </Link>
          ))}
        </div>
      )}
      <AppPanel />
    </div>
  );
}
