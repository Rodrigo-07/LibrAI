import { useSyncExternalStore } from "react";

const query = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

export function useReducedMotion() {
  return useSyncExternalStore(
    listener => { query?.addEventListener("change", listener); return () => query?.removeEventListener("change", listener); },
    () => Boolean(query?.matches),
  );
}
