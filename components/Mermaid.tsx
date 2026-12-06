"use client";

import { useEffect } from "react";

/** Renders ```mermaid code blocks inside .prose as diagrams (loaded only on pages that have one). */
export function Mermaid() {
  useEffect(() => {
    const blocks = [...document.querySelectorAll<HTMLElement>(".prose pre > code.language-mermaid")];
    if (!blocks.length) return;
    let cancelled = false;
    (async () => {
      const { default: mermaid } = await import("mermaid");
      const dark = document.documentElement.dataset.theme === "dark";
      mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral", securityLevel: "strict" });
      for (const [i, code] of blocks.entries()) {
        if (cancelled) return;
        const pre = code.parentElement!;
        try {
          const { svg } = await mermaid.render(`mmd-${i}-${Date.now()}`, code.textContent ?? "");
          const fig = document.createElement("figure");
          fig.className = "diagram";
          fig.innerHTML = svg;
          pre.replaceWith(fig);
        } catch {
          pre.classList.add("diagram-error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
