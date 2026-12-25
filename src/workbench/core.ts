import type { Field, Params } from "../tools";
import type { Specialty } from "../suite-catalog";
import { badges } from "./icons";
export type Result = string | Blob | Uint8Array;
export type Operation = Specialty & {
  sample: string;
  transform: (value: string, p: Params, file: File) => Result | Promise<Result>;
};
type Group =
  "Text" | "Developer" | "Data" | "Calculators" | "Design" | "Images" | "PDFs";
export function field(
  key: string,
  label: string,
  v: string | number,
  ...rest: string[]
): Field {
  return [
    key,
    label,
    String(v),
    rest.length ? [String(v), ...rest] : undefined,
  ];
}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
export function number(
  v: string,
  min = -Infinity,
  max = Infinity,
  integer = false,
) {
  const n = Number(v);
  check(
    v?.trim() &&
      Number.isFinite(n) &&
      n >= min &&
      n <= max &&
      (!integer || Number.isSafeInteger(n)),
    "Enter a valid " +
      (integer ? "whole " : "") +
      "number" +
      (isFinite(min) && isFinite(max)
        ? " between " + min + " and " + max
        : "") +
      ".",
  );
  return n;
}
export const count = (v: string, max = 10000, min = 1) =>
  number(v, min, max, true);
export const lines = (s: string) => s.replace(/\r\n?/g, "\n").split("\n");
export const unique = <T>(a: T[]) => [...new Set(a)];
export const escapeMarkup = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const pretty = (v: unknown) => JSON.stringify(v, null, 2);
export function collection(
  group: Group,
  suite: string,
  inputs: string,
  example: string,
) {
  const tools: Operation[] = [];
  function add(
    id: string,
    label: string,
    hint: string,
    transform: Operation["transform"],
    settings: Field[] = [],
    output = "text",
    sample = example,
  ) {
    const fields: Field[] = sample
      ? [["data", "Paste text or add a file", ""], ...settings]
      : settings;
    tools.push({
      id,
      label,
      hint,
      transform,
      fields,
      output,
      sample,
      group,
      suite,
      inputs: inputs.split(" "),
      art: group,
      Icon: badges[id],
    });
  }
  return { tools, add };
}
