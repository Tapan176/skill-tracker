"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useProgress } from "@/components/progress";

export interface Card {
  key: string;
  topicId: string;
  roadmap: string;
  topic: string;
  q: string;
  answerHtml: string;
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function Flashcards({ cards, roadmaps }: { cards: Card[]; roadmaps: string[] }) {
  const { get, set } = useProgress();
  const [roadmap, setRoadmap] = useState("all");
  const [onlyRevisit, setOnlyRevisit] = useState(false);
  const [seed, setSeed] = useState(0);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);

  // Order is fixed per shuffle; filtering happens after so marking a card doesn't reshuffle the deck.
  const ordered = useMemo(() => (seed ? shuffle(cards) : cards), [cards, seed]);
  const deck = ordered.filter(
    (c) => (roadmap === "all" || c.roadmap === roadmap) && (!onlyRevisit || get(c.topicId) === "revisit"),
  );

  const card = deck[i % Math.max(deck.length, 1)];
  const go = (d: number) => {
    setShown(false);
    setI((x) => (x + d + deck.length) % deck.length);
  };
  const reset = () => {
    setI(0);
    setShown(false);
  };

  return (
    <div className="flash">
      <div className="flash-controls">
        <select value={roadmap} onChange={(e) => (setRoadmap(e.target.value), reset())} aria-label="Roadmap">
          <option value="all">All roadmaps</option>
          {roadmaps.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={onlyRevisit} onChange={(e) => (setOnlyRevisit(e.target.checked), reset())} /> Only topics marked
          &ldquo;Revisit&rdquo;
        </label>
        <button type="button" onClick={() => (setSeed((s) => s + 1), reset())}>
          Shuffle
        </button>
      </div>
      {!card ? (
        <p className="empty">No questions match. Add &lt;details&gt; items under &ldquo;## Revision questions&rdquo; in your topics.</p>
      ) : (
        <div className="flash-card">
          <div className="flash-meta">
            <span>
              {card.roadmap} · <Link href={`/${card.topicId}/`}>{card.topic}</Link>
            </span>
            <span>
              {(i % deck.length) + 1} / {deck.length}
            </span>
          </div>
          <p className="flash-q">{card.q}</p>
          {shown ? (
            <div className="prose flash-a" dangerouslySetInnerHTML={{ __html: card.answerHtml }} />
          ) : (
            <button type="button" className="primary" onClick={() => setShown(true)}>
              Reveal answer
            </button>
          )}
          <div className="flash-nav">
            <button type="button" onClick={() => go(-1)}>
              ← Prev
            </button>
            <button
              type="button"
              className={get(card.topicId) === "revisit" ? "s-revisit active" : undefined}
              onClick={() => set(card.topicId, get(card.topicId) === "revisit" ? "none" : "revisit")}
            >
              {get(card.topicId) === "revisit" ? "Marked for revisit" : "Mark topic for revisit"}
            </button>
            <button type="button" onClick={() => go(1)}>
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
