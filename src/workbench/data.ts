import {
  collection,
  field as f,
  check,
  count,
  number,
  lines,
  unique,
  pretty,
  escapeMarkup as esc,
} from "./core";
import Papa from "papaparse";
import type { Params, Field } from "../tools";
const sample =
  "Name,Team,Score\nAda,Blue,9\nGrace,Red,7\nAlan,Blue,8\nAda,Blue,9";
const { tools, add } = collection("Data", "business", "text csv", sample);
export default tools;
type Grid = string[][];
function csv(a: Grid) {
  let remaining = 8000000;
  for (const row of a)
    for (const cell of row) {
      remaining -= cell.length + 1;
      check(
        remaining >= 0,
        "Result too large. Try fewer rows or a shorter value.",
      );
    }
  return Papa.unparse(a, { newline: "\n" });
}
function parse(s: string, delimiter = /^[^,\r\n]*\t/.test(s) ? "\t" : ",") {
  const { data, errors } = Papa.parse<string[]>(s, {
    delimiter,
    skipEmptyLines: true,
  });
  check(
    !errors.length && data.length && data[0].length,
    "Check quotation marks and column separators.",
  );
  check(
    data.length <= 25000 &&
      data[0].length <= 500 &&
      data.length * data[0].length <= 250000,
    "Use up to 25,000 rows, 500 columns and 250,000 cells.",
  );
  check(
    data.every((row) => row.length === data[0].length),
    "Each row must have the same number of columns.",
  );
  return data;
}
function column(h: string[], key: string) {
  const i = h.indexOf(key);
  check(
    i >= 0 && h.lastIndexOf(key) === i,
    "Enter a unique column heading. Available columns include " +
      h.slice(0, 6).join(", ") +
      ".",
  );
  return i;
}
const table = (
  id: string,
  title: string,
  hint: string,
  fn: (h: string[], a: Grid, p: Params) => Grid,
  fields: Field[] = [],
  example = sample,
) =>
  add(
    id,
    title,
    hint,
    (s, p) => {
      const [h, ...a] = parse(s);
      return csv(fn(h, a, p));
    },
    fields,
    "csv",
    example,
  );
const name = f("column", "Column", "Name"),
  score = f("column", "Numeric column", "Score"),
  team = f("column", "Group column", "Team");
function groups(rows: Grid, i: number) {
  const m = new Map<string, Grid>();
  for (const row of rows) {
    if (!m.has(row[i])) m.set(row[i], []);
    m.get(row[i])!.push(row);
  }
  return [...m];
}
table(
  "trimCells",
  "Trim spreadsheet cells",
  "Remove surrounding whitespace from every cell.",
  (h, a) => [h, ...a].map((r) => r.map((x) => x.trim())),
  [],
  "Name,Score\n Ada , 8 ",
);
table(
  "csvUnique",
  "Remove duplicate rows",
  "Keep the first copy of each complete row.",
  (h, a) => [h, ...new Map(a.map((x) => [JSON.stringify(x), x])).values()],
);
table(
  "csvDuplicates",
  "Find repeated keys",
  "Return rows with non-unique values in a column.",
  (h, a, p) => [
    h,
    ...groups(a, column(h, p.column)).flatMap(([, rows]) =>
      rows.length > 1 ? rows : [],
    ),
  ],
  [name],
);
table(
  "csvEmpty",
  "Remove empty columns",
  "Drop columns without data below their headings.",
  (h, a) => {
    const keep = h.map((_, i) => a.some((r) => r[i].trim()));
    check(keep.some(Boolean), "All columns are empty.");
    return [h, ...a].map((r) => r.filter((_, i) => keep[i]));
  },
  [],
  "A,B,C\n1,,2\n3,,4",
);
table(
  "csvMissing",
  "Find incomplete rows",
  "Show rows containing blank cells.",
  (h, a) => [h, ...a.filter((r) => r.some((x) => !x.trim()))],
  [],
  "Name,Score\nAda,9\nAlan,",
);
table(
  "csvFill",
  "Fill missing cells",
  "Replace blanks with one value.",
  (h, a, p) => [h, ...a.map((r) => r.map((x) => (x.trim() ? x : p.fill)))],
  [f("fill", "Fill value", "Unknown")],
  "Name,Score\nAda,9\nAlan,",
);
table(
  "csvForward",
  "Fill down a column",
  "Carry the previous value into gaps.",
  (h, a, p) => {
    const i = column(h, p.column);
    let prev = "";
    for (const r of a) prev = r[i] = r[i] || prev;
    return [h, ...a];
  },
  [team],
  "Name,Team\nAda,Blue\nAlan,",
);
table(
  "csvColumns",
  "Select CSV columns",
  "Keep and reorder columns by heading.",
  (h, a, p) => {
    const cols = p.order.split(",").map((k) => column(h, k.trim()));
    check(
      cols.length <= h.length && unique(cols).length === cols.length,
      "Select each column once.",
    );
    return [h, ...a].map((r) => cols.map((i) => r[i]));
  },
  [f("order", "Headings in order", "Score, Name")],
);
table(
  "csvRename",
  "Rename a column",
  "Change a heading without editing the records.",
  (h, a, p) => {
    check(!h.includes(p.title), "That heading already exists.");
    h[column(h, p.column)] = p.title;
    return [h, ...a];
  },
  [name, f("title", "New heading", "Student")],
);
table(
  "csvSort",
  "Sort CSV rows",
  "Order records by text or number.",
  (h, a, p) => {
    const i = column(h, p.column),
      dir = p.order === "Ascending" ? 1 : -1;
    const c = new Intl.Collator("en", { numeric: true });
    return [
      h,
      ...a.sort(
        (r, t) =>
          dir *
          (p.mode === "Number"
            ? number(r[i]) - number(t[i])
            : c.compare(r[i], t[i])),
      ),
    ];
  },
  [
    f("column", "Column", "Score"),
    f("mode", "Sort as", "Number", "Text"),
    f("order", "Order", "Ascending", "Descending"),
  ],
);
table(
  "csvFilter",
  "Filter CSV rows",
  "Keep records matching a column condition.",
  (h, a, p) => {
    const i = column(h, p.column);
    return [
      h,
      ...a.filter((r) =>
        p.test === "Equals"
          ? r[i] === p.match
          : p.test === "Contains"
            ? r[i].includes(p.match)
            : p.test === "Above"
              ? number(r[i]) > number(p.match)
              : number(r[i]) < number(p.match),
      ),
    ];
  },
  [
    f("column", "Column", "Team"),
    f("test", "Comparison", "Equals", "Contains", "Above", "Below"),
    f("match", "Value", "Blue"),
  ],
);
table(
  "csvTranspose",
  "Transpose table",
  "Swap rows with columns, including headers.",
  (h, a) => h.map((_, i) => [h, ...a].map((r) => r[i])),
);
table(
  "csvNumber",
  "Add row IDs",
  "Give every row a sequential identifier.",
  (h, a, p) => [
    ["ID", ...h],
    ...a.map((r, i) => [String(count(p.first, 1000000, 0) + i), ...r]),
  ],
  [f("first", "Starting ID", 1)],
);
table(
  "csvSlice",
  "Extract row range",
  "Save selected data rows with their header.",
  (h, a, p) => {
    const i = count(p.first, a.length);
    return [h, ...a.slice(i - 1, count(p.last, a.length, i))];
  },
  [f("first", "From row", 1), f("last", "To row", 2)],
);
table(
  "csvSplitColumn",
  "Split a column",
  "Separate a field into multiple columns.",
  (h, a, p) => {
    const i = column(h, p.column),
      parts = a.map((r) => r[i].split(p.sep)),
      n = Math.max(...parts.map((v) => v.length));
    check(n >= 2 && n <= 100, "Choose a delimiter producing 2 to 100 columns.");
    return [h, ...a].map((r, j) => [
      ...r.slice(0, i),
      ...Array.from({ length: n }, (_, k) =>
        j ? (parts[j - 1][k] ?? "") : h[i] + " " + (k + 1),
      ),
      ...r.slice(i + 1),
    ]);
  },
  [name, f("sep", "Separator", "-")],
  "Name,Age\nAda-Lovelace,26\nAlan-Turing,30",
);
table(
  "csvJoinColumns",
  "Combine columns",
  "Append a joined field from two headings.",
  (h, a, p) => {
    const i = column(h, p.left),
      j = column(h, p.right);
    return [[...h, "Combined"], ...a.map((r) => [...r, r[i] + p.sep + r[j]])];
  },
  [
    f("left", "First column", "Name"),
    f("right", "Second column", "Team"),
    f("sep", "Separator", " - "),
  ],
);
table(
  "csvGroup",
  "Group and aggregate",
  "Summarise a numeric column by group.",
  (h, a, p) => {
    const j = column(h, p.measure);
    return [
      [p.column, p.fn],
      ...groups(a, column(h, p.column)).map(([k, rs]) => {
        const sum = rs.reduce((t, r) => t + number(r[j]), 0);
        return [
          k,
          String(
            p.fn === "Sum"
              ? sum
              : p.fn === "Average"
                ? sum / rs.length
                : rs.length,
          ),
        ];
      }),
    ];
  },
  [
    team,
    f("measure", "Numeric column", "Score"),
    f("fn", "Calculate", "Sum", "Average", "Count"),
  ],
);
table(
  "csvCounts",
  "Column value counts",
  "Count occurrences of every distinct value.",
  (h, a, p) => [
    [p.column, "Count"],
    ...groups(a, column(h, p.column)).map(([k, r]) => [k, String(r.length)]),
  ],
  [team],
);
table(
  "csvCrosstab",
  "Cross-tabulation",
  "Count combinations of two categorical fields.",
  (h, a, p) => {
    const i = column(h, p.row),
      j = column(h, p.col),
      cols = unique(a.map((r) => r[j])),
      rows = groups(a, i);
    check(
      rows.length * cols.length <= 100000 && cols.length <= 500,
      "Choose fewer unique values.",
    );
    return [
      [p.row, ...cols],
      ...rows.map(([k, rs]) => {
        const counts = new Map(groups(rs, j));
        return [k, ...cols.map((c) => String(counts.get(c)?.length ?? 0))];
      }),
    ];
  },
  [f("row", "Row heading", "Name"), f("col", "Column heading", "Team")],
);
table(
  "csvUnpivot",
  "Unpivot columns",
  "Convert a wide table to key, field and value rows.",
  (h, a, p) => {
    const i = column(h, p.column);
    check(h.length > 1, "Use at least two columns.");
    return [
      [p.column, "Field", "Value"],
      ...a.flatMap((r) =>
        h.flatMap((k, j) => (i === j ? [] : [[r[i], k, r[j]]])),
      ),
    ];
  },
  [name],
);
table(
  "csvProfile",
  "CSV column profile",
  "Report blank, unique and numeric counts by column.",
  (h, a) => [
    ["Column", "Rows", "Empty", "Distinct", "Numbers"],
    ...h.map((k, i) => {
      const v = a.map((r) => r[i].trim()).filter(Boolean);
      return [
        k,
        String(a.length),
        String(a.length - v.length),
        String(unique(v).length),
        String(v.filter((x) => Number.isFinite(+x)).length),
      ];
    }),
  ],
);
table(
  "csvOutliers",
  "Find numeric outliers",
  "Flag rows outside the 1.5 interquartile range fences.",
  (h, a, p) => {
    const i = column(h, p.column),
      v = a.map((r) => number(r[i])).sort((x, y) => x - y);
    check(v.length >= 4, "Use four or more values.");
    const q1 = v[Math.floor((v.length - 1) / 4)],
      q3 = v[Math.floor((v.length - 1) * 0.75)],
      d = (q3 - q1) * 1.5;
    return [h, ...a.filter((r) => +r[i] < q1 - d || +r[i] > q3 + d)];
  },
  [score],
  "Score\n1\n2\n3\n4\n5\n100",
);
table(
  "csvRunning",
  "Running total",
  "Append the cumulative sum of a column.",
  (h, a, p) => {
    const i = column(h, p.column);
    let sum = 0;
    return [
      [...h, "Running total"],
      ...a.map((r) => [...r, String((sum += number(r[i])))]),
    ];
  },
  [score],
);
table(
  "csvRank",
  "Rank rows",
  "Append descending ranks with equal values tied.",
  (h, a, p) => {
    const i = column(h, p.column),
      v = a.map((r) => number(r[i])).sort((x, y) => y - x),
      ranks = new Map<number, number>();
    v.forEach((x, j) => {
      if (!ranks.has(x)) ranks.set(x, j + 1);
    });
    return [[...h, "Rank"], ...a.map((r) => [...r, String(ranks.get(+r[i]))])];
  },
  [score],
);
table(
  "csvRatio",
  "Column percentage share",
  "Compute each value as a percentage of its column total.",
  (h, a, p) => {
    const i = column(h, p.column),
      sum = a.reduce((t, r) => t + number(r[i]), 0);
    check(sum !== 0, "The total cannot be zero.");
    return [
      [...h, "Share (%)"],
      ...a.map((r) => [...r, ((+r[i] / sum) * 100).toFixed(2)]),
    ];
  },
  [score],
);
table(
  "csvCalc",
  "Column arithmetic",
  "Add, subtract, multiply or divide two numeric columns.",
  (h, a, p) => {
    const i = column(h, p.a),
      j = column(h, p.b);
    return [
      [...h, p.operation],
      ...a.map((r) => {
        const x = number(r[i]),
          y = number(r[j]);
        check(p.operation !== "Divide" || y !== 0, "Cannot divide by zero.");
        return [
          ...r,
          String(
            p.operation === "Add"
              ? x + y
              : p.operation === "Subtract"
                ? x - y
                : p.operation === "Multiply"
                  ? x * y
                  : x / y,
          ),
        ];
      }),
    ];
  },
  [
    f("a", "First column", "Qty"),
    f("b", "Second column", "Price"),
    f("operation", "Operation", "Multiply", "Divide", "Add", "Subtract"),
  ],
  "Qty,Price\n3,8\n2,15",
);
table(
  "csvMask",
  "Mask a column",
  "Hide all but the final characters of each value.",
  (h, a, p) => {
    const i = column(h, p.column),
      n = count(p.keep, 100, 0);
    for (const r of a)
      r[i] = Array.from(r[i])
        .map((x, j, arr) => (j < arr.length - n ? "*" : x))
        .join("");
    return [h, ...a];
  },
  [name, f("keep", "Visible characters", 1)],
);
table(
  "csvFormula",
  "Spreadsheet formula guard",
  "Prefix cells beginning with formula characters with an apostrophe.",
  (h, a) =>
    [h, ...a].map((r) => r.map((x) => (/^\s*[=+\-@]/.test(x) ? "'" + x : x))),
  [],
  "Cell\n=1+2",
);
add(
  "csvTsv",
  "CSV to TSV",
  "Create a tab-separated spreadsheet.",
  (s) => Papa.unparse(parse(s), { delimiter: "\t" }),
  [],
  "tsv",
);
add(
  "tsvCsv",
  "TSV to CSV",
  "Convert copied spreadsheet rows to quoted CSV.",
  (s) => csv(parse(s, "\t")),
  [],
  "csv",
  sample.replaceAll(",", "\t"),
);
add(
  "csvSemicolon",
  "Change CSV delimiter",
  "Convert comma-separated fields to semicolons or pipes.",
  (s, p) => Papa.unparse(parse(s), { delimiter: p.delimiter }),
  [f("delimiter", "New delimiter", ";", "|")],
  "text",
);
add(
  "csvMarkdown",
  "CSV to Markdown table",
  "Turn spreadsheet data into a Markdown table.",
  (s) => {
    const [h, ...a] = parse(s);
    return [h, h.map(() => "---"), ...a]
      .map(
        (r) =>
          "| " +
          r
            .map((x) => esc(x).replaceAll("|", "\\|").replace(/\r?\n/g, "<br>"))
            .join(" | ") +
          " |",
      )
      .join("\n");
  },
  [],
  "md",
);
add(
  "csvHtml",
  "CSV to HTML table",
  "Build a table with accessible column headers.",
  (s) =>
    "<table>\n" +
    parse(s)
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map((x) =>
              i
                ? "<td>" + esc(x) + "</td>"
                : '<th scope="col">' + esc(x) + "</th>",
            )
            .join("") +
          "</tr>",
      )
      .join("\n") +
    "\n</table>",
  [],
  "html",
);
add(
  "csvXml",
  "CSV to XML",
  "Create one XML record per row.",
  (s) => {
    const [h, ...a] = parse(s);
    const headings = h.map(esc);
    check(
      headings.join("").length * a.length <= 8000000,
      "Shorten the column headings or use fewer rows.",
    );
    return (
      "<rows>" +
      a
        .map(
          (r) =>
            "<row>" +
            r
              .map(
                (x, i) =>
                  '<cell name="' + headings[i] + '">' + esc(x) + "</cell>",
              )
              .join("") +
            "</row>",
        )
        .join("") +
      "</rows>"
    );
  },
  [],
  "xml",
);
add(
  "csvArray",
  "CSV to JSON matrix",
  "Preserve headers and cell positions as nested arrays.",
  (s) => pretty(parse(s)),
  [],
  "json",
);
add(
  "csvChart",
  "CSV bar chart",
  "Plot a numeric column as an SVG chart.",
  (s, p) => {
    const [h, ...a] = parse(s),
      i = column(h, p.label),
      j = column(h, p.measure),
      v = a.map((r) => number(r[j], 0));
    check(
      a.length && a.length <= 100 && Math.max(...v) > 0,
      "Use 1 to 100 rows with positive values.",
    );
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="700" height="' +
      (a.length * 40 + 24) +
      '"><rect width="100%" height="100%" fill="white"/>' +
      a
        .map(
          (r, k) =>
            '<g transform="translate(16 ' +
            (k * 40 + 12) +
            ')"><text y="21">' +
            esc(r[i].slice(0, 16)) +
            '</text><rect x="155" width="' +
            (395 * v[k]) / Math.max(...v) +
            '" height="30" rx="6" fill="#4657bf"/><text x="564" y="21">' +
            v[k] +
            "</text></g>",
        )
        .join("") +
      "</svg>"
    );
  },
  [f("label", "Label column", "Name"), f("measure", "Numeric column", "Score")],
  "svg",
);
