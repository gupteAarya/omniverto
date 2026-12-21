// Page numbers are one-based; preserve the typed order and remove duplicates.
export function parsePdfPages(value: string, count: number): number[] {
  if (value.trim().toLowerCase() === "all")
    return Array.from({ length: count }, (_, index) => index + 1);
  if (!value.trim()) throw Error("Select at least one page.");
  const selected = new Set<number>();
  for (const range of value.split(",")) {
    if (!/^\s*\d+\s*(?:-\s*\d+\s*)?$/.test(range))
      throw Error("Use pages like 1,3-5, or select All pages.");
    const [first, last = first] = range.split("-").map(Number);
    if (
      !Number.isSafeInteger(first) ||
      !Number.isSafeInteger(last) ||
      first < 1 ||
      last < first ||
      last > count
    )
      throw Error("Choose pages between 1 and " + count + ".");
    for (let page = first; page <= last; page++) selected.add(page);
  }
  return [...selected];
}

// Compact adjacent pages without changing the requested export order.
export function formatPdfPages(pages: number[], count: number) {
  if (
    pages.length === count &&
    pages.every((page, index) => page === index + 1)
  )
    return "all";
  const ranges: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const first = pages[i];
    let last = first;
    while (pages[i + 1] === last + 1) last = pages[++i];
    ranges.push(first === last ? String(first) : first + "-" + last);
  }
  return ranges.join(",");
}
