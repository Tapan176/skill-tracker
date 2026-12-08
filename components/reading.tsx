"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const LAST = "learnbook:last:v1";
type Last = { href: string; title: string; roadmap: string };

/** Thin bar under the header showing how far through the article you are. */
export function ReadingProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      setPct(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div className="reading-progress" style={{ transform: `scaleX(${pct / 100})` }} aria-hidden />;
}

/** Remembers the topic you are reading so Home can offer "Continue reading". */
export function RememberVisit(last: Last) {
  useEffect(() => {
    try {
      localStorage.setItem(LAST, JSON.stringify(last));
    } catch {}
  }, [last.href, last.title, last.roadmap]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function ContinueReading() {
  const [last, setLast] = useState<Last | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(LAST) ?? "null") as Last | null;
      if (v?.href?.startsWith("/")) setLast(v);
    } catch {}
  }, []);
  if (!last) return null;
  return (
    <Link href={last.href} className="continue">
      <small>Continue reading · {last.roadmap}</small>
      <strong>{last.title}</strong>
      <span aria-hidden className="continue-arrow">→</span>
    </Link>
  );
}

/**
 * Tap an image or diagram in an article to view it full screen, with zoom
 * buttons and free panning. Wide charts are unreadable at phone width otherwise.
 */
export function Zoomable() {
  const [node, setNode] = useState<{ html: string; label: string } | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const prose = document.querySelectorAll<HTMLElement>(".prose");
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("a")) return;
      const img = t.closest<HTMLImageElement>("img");
      const fig = t.closest<HTMLElement>("figure.diagram");
      const chart = t.closest<HTMLElement>("figure.chart");
      if (img) {
        const c = img.cloneNode() as HTMLImageElement;
        c.removeAttribute("width");
        c.removeAttribute("height");
        c.removeAttribute("loading");
        setNode({ html: c.outerHTML, label: img.alt || "Image" });
      } else if (chart) {
        setNode({ html: chart.outerHTML, label: chart.querySelector("figcaption")?.textContent || "Chart" });
      } else if (fig) {
        setNode({ html: fig.innerHTML, label: "Diagram" });
      } else return;
      setScale(1);
    };
    prose.forEach((p) => p.addEventListener("click", onClick));
    // Mark zoomable things so CSS can show a zoom cursor/hint.
    prose.forEach((p) => p.classList.add("zoomable"));
    return () => prose.forEach((p) => p.removeEventListener("click", onClick));
  }, []);

  useEffect(() => {
    if (!node) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNode(null);
    document.documentElement.classList.add("sheet-open");
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("sheet-open");
      window.removeEventListener("keydown", onKey);
    };
  }, [node]);

  if (!node) return null;
  return (
    <div className="zoom" role="dialog" aria-modal="true" aria-label={node.label}>
      <div className="zoom-bar">
        <button type="button" onClick={() => setScale((s) => Math.max(0.5, s - 0.5))} aria-label="Zoom out">−</button>
        <span>{Math.round(scale * 100)}%</span>
        <button type="button" onClick={() => setScale((s) => Math.min(5, s + 0.5))} aria-label="Zoom in">+</button>
        <button type="button" className="zoom-close" onClick={() => setNode(null)} aria-label="Close">✕</button>
      </div>
      <div className="zoom-stage" onClick={(e) => e.target === e.currentTarget && setNode(null)}>
        <div className="zoom-content" style={{ width: `${scale * 100}%` }} dangerouslySetInnerHTML={{ __html: node.html }} />
      </div>
    </div>
  );
}
