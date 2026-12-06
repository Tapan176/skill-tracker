"use client";

export function ThemeToggle() {
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label="Toggle dark mode"
      onClick={() => {
        const root = document.documentElement;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        localStorage.setItem("learnbook:theme", next);
      }}
    >
      ◐
    </button>
  );
}

/** Inline script so the saved theme applies before first paint. */
export const themeScript = `try{var t=localStorage.getItem("learnbook:theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}`;
