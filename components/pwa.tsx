"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

function isStandalone() {
  return matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}
function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** Registers the service worker once, in production builds only. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

function useInstall() {
  const [, force] = useState(0);
  const [env, setEnv] = useState({ standalone: false, ios: false, ready: false });
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    setEnv({ standalone: isStandalone(), ios: isIOS(), ready: true });
    return () => void listeners.delete(l);
  }, []);
  return { canPrompt: !!deferred, ...env };
}

async function promptInstall() {
  if (!deferred) return;
  await deferred.prompt();
  await deferred.userChoice;
  deferred = null;
  listeners.forEach((l) => l());
}

/** Compact header button, shown only when the browser offers installation. */
export function InstallButton() {
  const { canPrompt, standalone } = useInstall();
  if (!canPrompt || standalone) return null;
  return (
    <button type="button" className="install-btn" onClick={promptInstall}>
      Install
    </button>
  );
}

/** Home-page panel: install instructions for every platform, plus "save for offline". */
export function AppPanel() {
  const { canPrompt, standalone, ios, ready } = useInstall();
  const [status, setStatus] = useState("");

  const saveOffline = async () => {
    const reg = await navigator.serviceWorker?.ready;
    if (!reg?.active) return setStatus("Offline saving works on the deployed site.");
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => {
      const d = e.data as { done?: number; total: number; finished?: boolean };
      setStatus(d.finished ? `Saved ${d.total} pages. They open without internet.` : `Saving ${d.done}/${d.total}...`);
    };
    setStatus("Starting...");
    reg.active.postMessage({ type: "cache-all" }, [ch.port2]);
  };

  if (!ready) return null;
  return (
    <section className="app-panel">
      <div>
        <strong>{standalone ? "Running as an app" : "Use it like an app"}</strong>
        <p>
          {standalone
            ? "You're using the installed app."
            : canPrompt
              ? "Install learnbook on this device for a home-screen icon and full-screen reading."
              : ios
                ? "On iPhone or iPad: tap the Share button in Safari, then “Add to Home Screen”."
                : "In your browser menu, choose “Install app” or “Add to Home screen”."}
        </p>
      </div>
      <div className="app-actions">
        {canPrompt && !standalone && (
          <button type="button" className="primary" onClick={promptInstall}>
            Install app
          </button>
        )}
        <button type="button" onClick={saveOffline}>
          Save all for offline
        </button>
      </div>
      {status && <small className="muted">{status}</small>}
    </section>
  );
}
