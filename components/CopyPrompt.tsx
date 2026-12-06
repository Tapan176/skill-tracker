"use client";

import { useState } from "react";

export function CopyPrompt({ prompt, editHref }: { prompt: string; editHref: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = prompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  return (
    <div className="draft-panel">
      <strong>This topic is planned but not written yet.</strong>
      <ol>
        <li>Copy the prompt and paste it into any AI chat (ChatGPT, Claude, Gemini...).</li>
        <li>Open the file on GitHub, replace everything with the AI&apos;s file, and commit.</li>
      </ol>
      <div className="app-actions">
        <button type="button" className="primary" onClick={copy}>
          {copied ? "Copied!" : "Copy AI prompt"}
        </button>
        <a className="btn" href={editHref} target="_blank" rel="noreferrer">
          Open file on GitHub
        </a>
      </div>
      <details>
        <summary>Show prompt</summary>
        <pre className="prompt-pre">{prompt}</pre>
      </details>
    </div>
  );
}
