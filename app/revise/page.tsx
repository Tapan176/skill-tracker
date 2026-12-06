import { loadContent, renderMarkdown } from "@/lib/content";
import { Flashcards, type Card } from "./Flashcards";

export const metadata = { title: "Revise" };

export default async function RevisePage() {
  const { roadmaps } = loadContent();
  const cards: Card[] = [];
  for (const r of roadmaps) {
    for (const t of r.topics.values()) {
      for (const [i, q] of t.questions.entries()) {
        cards.push({
          key: `${r.slug}/${t.slug}#${i}`,
          topicId: `${r.slug}/${t.slug}`,
          roadmap: r.meta.title,
          topic: t.meta.title,
          q: q.q,
          answerHtml: await renderMarkdown(q.answer, r.slug),
        });
      }
    }
  }
  return (
    <div className="container narrow">
      <h1>Revise</h1>
      <p className="lead">Questions pulled from every topic&apos;s &ldquo;Revision questions&rdquo; section. Answer in your head, then reveal.</p>
      <Flashcards cards={cards} roadmaps={roadmaps.map((r) => r.meta.title)} />
    </div>
  );
}
