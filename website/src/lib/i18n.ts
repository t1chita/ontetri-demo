import { useSyncExternalStore } from "react";

export type Lang = "ka" | "en";
const KEY = "ontetri-lang";
const listeners = new Set<() => void>();

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "ka";
  } catch {
    return "ka";
  }
}
export function setLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* storage unavailable */
  }
  document.documentElement.lang = lang;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
/** Georgian on the server and first paint; the visitor's saved choice after hydration. */
export function useLang(): Lang {
  const lang = useSyncExternalStore(subscribe, read, () => "ka" as Lang);
  if (typeof document !== "undefined") document.documentElement.lang = lang;
  return lang;
}
