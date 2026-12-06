"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    PagefindUI?: new (opts: Record<string, unknown>) => unknown;
  }
}

export function SearchUI() {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.ready) return;
    el.dataset.ready = "1";
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/pagefind/pagefind-ui.css";
    document.head.appendChild(css);
    const s = document.createElement("script");
    s.src = "/pagefind/pagefind-ui.js";
    s.onload = () => {
      if (!window.PagefindUI) return setFailed(true);
      new window.PagefindUI({ element: el, showSubResults: true, showImages: false, autofocus: true, resetStyles: false });
      const q = new URLSearchParams(location.search).get("q");
      const input = el.querySelector("input");
      if (q && input) {
        input.value = q;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    s.onerror = () => setFailed(true);
    document.body.appendChild(s);
  }, []);

  return (
    <>
      <div ref={ref} className="pagefind" />
      {failed && (
        <p className="empty">
          The search index is built during <code>npm run build</code>. Run a build (or use the deployed site) to search.
        </p>
      )}
    </>
  );
}
