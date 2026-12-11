import { useState } from "react";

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
