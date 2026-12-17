import { useSyncExternalStore } from "react";

/**
 * The opening screen (#splash in index.html) stays until every "hold" is released:
 * the app holds it while it starts, and the home page holds it until its products and
 * leopard picture are ready. It shows for at least MIN_MS so the tail animation is seen,
 * and never longer than MAX_MS (the free API can take up to a minute to wake up).
 */
const MIN_MS = 1100;
const MAX_MS = 7000;
const FADE_MS = 600;

const holds = new Set<string>();
const listeners = new Set<() => void>();
let finished = typeof document === "undefined" || !document.getElementById("splash");
let checkTimer: number | undefined;

const notify = () => listeners.forEach((listener) => listener());

const finish = () => {
  if (finished) return;
  finished = true;
  const splash = document.getElementById("splash");
  if (splash) {
    splash.classList.add("splash-out");
    window.setTimeout(() => splash.remove(), FADE_MS);
  }
  notify();
};

const check = () => {
  if (finished || holds.size > 0) return;
  const wait = MIN_MS - performance.now();
  window.clearTimeout(checkTimer);
  if (wait > 0) checkTimer = window.setTimeout(check, wait);
  else finish();
};

if (!finished) window.setTimeout(finish, Math.max(0, MAX_MS - performance.now()));

export const holdSplash = (key: string) => {
  if (!finished) holds.add(key);
};

export const releaseSplash = (key: string) => {
  if (holds.delete(key)) check();
};

/** True once the opening screen has started to fade, so page animations can begin. */
export const useSplashDone = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => finished,
    () => true,
  );
