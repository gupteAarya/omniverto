import { spec, step, type Step } from "./tools";

export const plannerURL = import.meta.env?.VITE_PLANNER_URL;
export function validatePlan(data: unknown): Step[] {
  if (!Array.isArray(data) || !data.length || data.length > 12)
    throw Error("I couldn’t find a reliable plan. Try a simpler request.");
  return data.map((item) => {
    const fields = spec(item.id).fields;
    const p = item.p ?? {};
    if (
      typeof p !== "object" ||
      Array.isArray(p) ||
      Object.entries(p).some(
        ([key, value]) =>
          typeof value !== "string" ||
          !fields.some(([name]) => name === key) ||
          /password|^values$/i.test(key),
      )
    )
      throw Error("The suggested settings are invalid. Try another request.");
    return step(item.id, p);
  });
}
export async function remotePlan(
  prompt: string,
  kinds: string[],
  signal: AbortSignal,
) {
  const response = await fetch(plannerURL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    body: JSON.stringify({ prompt, kinds }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  if (!response.ok)
    throw Error(
      "Cloud planning is unavailable. Try a tool name or use the editor.",
    );
  return {
    steps: validatePlan((await response.json()).steps),
    source: "Cloud AI",
  };
}
