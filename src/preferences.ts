import { useRef, useState } from "react";

export function usePreference(name: string, fallback: boolean) {
  const key = "omniverto." + name;
  const [saved, setSaved] = useState<boolean | null>(() => {
    try {
      const value = localStorage.getItem(key);
      return value === null ? null : value === "true";
    } catch {
      return null;
    }
  });
  function update(value: boolean) {
    setSaved(value);
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // The setting still applies for this session when storage is restricted.
    }
  }
  return [saved ?? fallback, update] as const;
}

const startPreference = "start-in-tools";
const visitsKey = "omniverto.tools-visits";
const week = 7 * 24 * 60 * 60 * 1000;

export function hasStartPagePreference() {
  try {
    return localStorage.getItem("omniverto." + startPreference) !== null;
  } catch {
    return false;
  }
}

export function useStartPage() {
  const [startInTools, setStartInTools] = usePreference(startPreference, false);
  const [suggest, setSuggest] = useState(false);
  const counted = useRef(false);

  function choose(enabled: boolean) {
    setStartInTools(enabled);
    setSuggest(false);
    counted.current = true;
    try {
      localStorage.removeItem(visitsKey);
    } catch {
      // The choice still applies for this visit.
    }
  }

  function noticeToolsVisit() {
    if (counted.current) {
      setSuggest(false);
      return;
    }
    counted.current = true;
    try {
      // An explicit preference (including Home) ends the suggestion permanently.
      if (hasStartPagePreference()) return;
      const now = Date.now();
      const stored = JSON.parse(localStorage.getItem(visitsKey) ?? "[]");
      if (stored === "asked") return;
      const visits = Array.isArray(stored)
        ? stored.filter(
            (t) => typeof t === "number" && t > now - week && t <= now,
          )
        : [];
      if (visits.length >= 2) {
        // Keep Home unless the user accepts. Leaving without answering also dismisses it.
        localStorage.setItem(visitsKey, JSON.stringify("asked"));
        setSuggest(true);
      } else {
        localStorage.setItem(visitsKey, JSON.stringify([...visits, now]));
      }
    } catch {
      // Skip the suggestion if browser storage is inaccessible.
    }
  }
  return { startInTools, choose, suggest, noticeToolsVisit };
}
