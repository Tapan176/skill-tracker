"use client";

import { useCallback, useEffect, useState } from "react";

export type Status = "none" | "learning" | "learned" | "revisit";
const KEY = "learnbook:progress:v1";
const EVENT = "learnbook:progress";

type Store = Record<string, Exclude<Status, "none">>;

function read(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Store;
  } catch {
    return {};
  }
}

export function useProgress() {
  const [store, setStore] = useState<Store>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setStore(read());
    sync();
    setReady(true);
    window.addEventListener("storage", sync);
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(EVENT, sync);
    };
  }, []);

  const set = useCallback((id: string, s: Status) => {
    const next = read();
    if (s === "none") delete next[id];
    else next[id] = s;
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const get = useCallback((id: string): Status => store[id] ?? "none", [store]);
  return { get, set, ready, store };
}

const LABELS: Record<Exclude<Status, "none">, string> = {
  learning: "Learning",
  learned: "Learned",
  revisit: "Revisit",
};

export function StatusButtons({ id }: { id: string }) {
  const { get, set } = useProgress();
  const cur = get(id);
  return (
    <div className="status-buttons" role="group" aria-label="Your progress on this topic">
      {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((s) => (
        <button
          key={s}
          type="button"
          className={`status-btn s-${s}`}
          aria-pressed={cur === s}
          onClick={() => set(id, cur === s ? "none" : s)}
        >
          {LABELS[s]}
        </button>
      ))}
    </div>
  );
}

export function StatusDot({ id }: { id: string }) {
  const { get } = useProgress();
  const s = get(id);
  return <span className={`dot s-${s}`} title={s === "none" ? "Not started" : LABELS[s]} aria-hidden />;
}

export function ProgressBar({ ids }: { ids: string[] }) {
  const { get, ready } = useProgress();
  const done = ids.filter((i) => get(i) === "learned").length;
  const revisit = ids.filter((i) => get(i) === "revisit").length;
  const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
  return (
    <div className="progress">
      <div className="bar" aria-hidden>
        <span style={{ width: `${ready ? pct : 0}%` }} />
      </div>
      <small>
        {done}/{ids.length} learned{revisit ? ` · ${revisit} to revisit` : ""}
      </small>
    </div>
  );
}
