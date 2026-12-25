import {
  collection,
  field as f,
  number,
  count,
  check,
  lines,
  pretty,
} from "./core";
const { tools, add } = collection(
  "Calculators",
  "student",
  "text",
  "12\n16\n25\n32\n35",
);
export default tools;
const units: Record<string, Record<string, number>> = {
  Length: {
    m: 1,
    km: 1000,
    cm: 0.01,
    mm: 0.001,
    in: 0.0254,
    ft: 0.3048,
    yd: 0.9144,
    mi: 1609.344,
  },
  Area: {
    "m²": 1,
    "ft²": 0.09290304,
    "km²": 1e6,
    ha: 1e4,
    acre: 4046.8564224,
    "cm²": 0.0001,
  },
  Volume: {
    L: 1,
    mL: 0.001,
    "m³": 1000,
    "US gallon": 3.785411784,
    "US cup": 0.2365882365,
    "Imperial gallon": 4.54609,
  },
  Mass: {
    kg: 1,
    lb: 0.45359237,
    g: 0.001,
    mg: 1e-6,
    oz: 0.028349523125,
    t: 1000,
  },
  Speed: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, knots: 1852 / 3600 },
  Duration: {
    hours: 3600,
    minutes: 60,
    seconds: 1,
    milliseconds: 0.001,
    days: 86400,
    weeks: 604800,
  },
  Angle: {
    degrees: Math.PI / 180,
    radians: 1,
    turns: 2 * Math.PI,
    gradians: Math.PI / 200,
  },
  Pressure: { bar: 1e5, psi: 6894.757293, Pa: 1, kPa: 1000, atm: 101325 },
  Energy: { kWh: 3600000, kJ: 1000, J: 1, Wh: 3600, kcal: 4184 },
  Power: { W: 1, kW: 1000, MW: 1e6, "mechanical hp": 745.699872 },
  Frequency: { MHz: 1e6, kHz: 1e3, Hz: 1, GHz: 1e9, rpm: 1 / 60 },
  Force: { N: 1, lbf: 4.448221615, kN: 1000, kgf: 9.80665 },
  Density: { "kg/m³": 1, "g/cm³": 1000, "lb/ft³": 16.01846337, "g/L": 1 },
  Torque: {
    "N·m": 1,
    "lb·ft": 1.355817948,
    "N·cm": 0.01,
    "lb·in": 0.112984829,
  },
  Acceleration: { "m/s²": 1, g: 9.80665, "ft/s²": 0.3048 },
  Storage: {
    MB: 1e6,
    MiB: 1048576,
    bytes: 1,
    bits: 0.125,
    KB: 1000,
    KiB: 1024,
    GB: 1e9,
    GiB: 2 ** 30,
    TB: 1e12,
    TiB: 2 ** 40,
  },
  Bandwidth: {
    Mbps: 1e6,
    "MB/s": 8e6,
    "MiB/s": 8 * 1048576,
    kbps: 1000,
    Gbps: 1e9,
    bps: 1,
  },
  Typography: { pt: 1, px: 0.75, pc: 12, in: 72, mm: 72 / 25.4 },
  Temperature: { "°C": 1, "°F": 1, K: 1 },
  "Fuel economy": {
    "L/100 km": 1,
    "US mpg": 235.214583,
    "km/L": 100,
    "UK mpg": 282.480936,
  },
};
const round = (x: number) => {
  check(Number.isFinite(x), "Result outside numeric range.");
  return String(+x.toPrecision(12));
};
const batch = (s: string, fn: (v: number) => number) =>
  lines(s)
    .filter((x) => x.trim())
    .map((x) => round(fn(number(x))))
    .join("\n");
for (const [name, scale] of Object.entries(units)) {
  const keys = Object.keys(scale);
  add(
    "unit" + name.replaceAll(" ", ""),
    name + " converter",
    "Convert " + name.toLowerCase() + " values, one number per line.",
    (s, { from, to }) =>
      batch(s, (x) => {
        if (name === "Temperature") {
          const c =
            from === "K" ? x - 273.15 : from === "°F" ? (x - 32) / 1.8 : x;
          check(c >= -273.15000001, "Below absolute zero.");
          return to === "K" ? c + 273.15 : to === "°F" ? c * 1.8 + 32 : c;
        }
        if (name === "Fuel economy") {
          check(x > 0, "Enter positive values.");
          const l = from === keys[0] ? x : scale[from] / x;
          return to === keys[0] ? l : scale[to] / l;
        }
        return (x * scale[from]) / scale[to];
      }),
    [f("from", "From", keys[0], ...keys.slice(1)), ["to", "To", keys[1], keys]],
  );
}
const values = (s: string) =>
  s
    .trim()
    .split(/[,\s;]+/)
    .map((x) => number(x));
const sorted = (s: string) => values(s).sort((a, b) => a - b);
function quantile(a: number[], q: number) {
  const x = q * (a.length - 1),
    i = Math.floor(x);
  return a[i] + (x - i) * (a[Math.ceil(x)] - a[i]);
}
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
const mean = (v: number[]) => sum(v) / v.length;
add(
  "describeNumbers",
  "Descriptive statistics",
  "Find the count, sum, mean, median and range.",
  (s) => {
    const v = sorted(s);
    return pretty({
      count: v.length,
      sum: sum(v),
      mean: mean(v),
      median: quantile(v, 0.5),
      min: v[0],
      max: v[v.length - 1],
    });
  },
  [],
  "json",
);
add(
  "percentile",
  "Percentile calculator",
  "Interpolate a percentile from sorted samples.",
  (s, p) => round(quantile(sorted(s), number(p.percent, 0, 100) / 100)),
  [f("percent", "Percentile", 90)],
);
add(
  "stdDev",
  "Standard deviation",
  "Measure the spread of a sample or population.",
  (s, p) => {
    const a = values(s),
      m = mean(a),
      d = a.length - (p.kind === "Sample" ? 1 : 0);
    check(d > 0, "Provide more values.");
    return round(Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / d));
  },
  [f("kind", "Data set", "Sample", "Population")],
);
add(
  "movingAverage",
  "Moving average",
  "Smooth a numeric series using complete rolling windows.",
  (s, p) => {
    const a = values(s),
      n = count(p.window, a.length);
    let t = sum(a.slice(0, n));
    const out = [round(t / n)];
    for (let i = n; i < a.length; i++) {
      t += a[i] - a[i - n];
      out.push(round(t / n));
    }
    return out.join("\n");
  },
  [f("window", "Window size", 3)],
);
add(
  "minMax",
  "Scale numbers to a range",
  "Rescale values while preserving their relative distances.",
  (s, p) => {
    const a = sorted(s),
      min = a[0],
      max = a[a.length - 1];
    check(min !== max, "Provide distinct numbers.");
    const x = number(p.low),
      y = number(p.high);
    return values(s)
      .map((v) => round(x + ((v - min) / (max - min)) * (y - x)))
      .join("\n");
  },
  [f("low", "New minimum", 0), f("high", "New maximum", 1)],
);
const pairs = (s: string) =>
  lines(s)
    .filter((x) => x.trim())
    .map((row) => {
      const a = values(row);
      check(a.length === 2, "Provide two numbers on each line.");
      return a;
    });
const data = "1,2\n2,5\n3,6\n4,8";
add(
  "weightedMean",
  "Weighted average",
  "Enter a value and its weight on each line.",
  (s) => {
    const a = pairs(s);
    check(
      a.every(([, w]) => w >= 0) && a.some(([, w]) => w > 0),
      "Use nonnegative weights with a positive total.",
    );
    return round(sum(a.map(([v, w]) => v * w)) / sum(a.map(([, w]) => w)));
  },
  [],
  "text",
  data,
);
add(
  "linearFit",
  "Linear regression",
  "Fit a straight line to pairs of x and y values.",
  (s) => {
    const a = pairs(s),
      x = mean(a.map((v) => v[0])),
      y = mean(a.map((v) => v[1])),
      b =
        sum(a.map(([u, v]) => (u - x) * (v - y))) /
        sum(a.map(([u]) => (u - x) ** 2));
    return "Slope: " + round(b) + "\nIntercept: " + round(y - b * x);
  },
  [],
  "text",
  data,
);
add(
  "percentChange",
  "Percentage change",
  "Compare old and new values on each line.",
  (s) =>
    pairs(s)
      .map(([a, b]) => round(((b - a) / Math.abs(a)) * 100) + "%")
      .join("\n"),
  [],
  "text",
  data,
);
add(
  "proportion",
  "Proportion solver",
  "Scale a list from one reference quantity to another.",
  (s, p) => batch(s, (x) => (x * number(p.target)) / number(p.base)),
  [f("base", "Original quantity", 4), f("target", "New quantity", 10)],
);
function gcd(x: number, y: number): number {
  return y ? gcd(y, x % y) : x;
}
add(
  "simplifyRatio",
  "Ratio simplifier",
  "Reduce positive integer ratios to lowest terms.",
  (s) =>
    pairs(s.replaceAll(":", " "))
      .map(([a, b]) => {
        check(
          [a, b].every((x) => x > 0 && Number.isSafeInteger(x)),
          "Use positive whole numbers.",
        );
        const d = gcd(a, b);
        return a / d + ":" + b / d;
      })
      .join("\n"),
  [],
  "text",
  "1920:1080\n1200:900",
);
add(
  "commonMultiple",
  "Least common multiple",
  "Find the first shared multiple of positive integers.",
  (s) =>
    String(
      values(s).reduce((a, b) => {
        const n = (a / gcd(a, b)) * b;
        check(
          Number.isSafeInteger(b) && b > 0 && Number.isSafeInteger(n),
          "Use smaller positive whole numbers.",
        );
        return n;
      }, 1),
    ),
  [],
  "text",
  "12,18,20",
);
add(
  "romanNumerals",
  "Roman numeral converter",
  "Write integers from 1 to 3999 as Roman numerals.",
  (s) =>
    values(s)
      .map((v) => {
        let x = count(String(v), 3999),
          out = "";
        for (const [n, symbol] of [
          [1000, "M"],
          [900, "CM"],
          [500, "D"],
          [400, "CD"],
          [100, "C"],
          [90, "XC"],
          [50, "L"],
          [40, "XL"],
          [10, "X"],
          [9, "IX"],
          [5, "V"],
          [4, "IV"],
          [1, "I"],
        ] as const)
          while (x >= n) {
            out += symbol;
            x -= n;
          }
        return out;
      })
      .join("\n"),
);
add(
  "scientific",
  "Scientific notation",
  "Write numbers in standard exponential notation.",
  (s, p) =>
    values(s)
      .map((x) => x.toExponential(count(p.digits, 15, 0)))
      .join("\n"),
  [f("digits", "Decimal places", 3)],
);
add(
  "roundList",
  "Round numbers",
  "Round a series to fixed decimal places.",
  (s, p) =>
    values(s)
      .map((x) => x.toFixed(count(p.digits, 15, 0)))
      .join("\n"),
  [f("digits", "Decimal places", 2)],
  "text",
  "1.23456\n34.56789",
);
add(
  "quadratic",
  "Quadratic equation solver",
  "Find real roots of ax² + bx + c = 0.",
  (s) => {
    const [a, b, c, ...rest] = values(s);
    check(
      a && c !== undefined && !rest.length,
      "Enter three coefficients with nonzero a.",
    );
    const d = b * b - 4 * a * c;
    return d < 0
      ? "No real roots"
      : [(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)]
          .map(round)
          .join("\n");
  },
  [],
  "text",
  "1,-5,6",
);
add(
  "hypotenuse",
  "Right triangle solver",
  "Find the hypotenuse and area from each pair of legs.",
  (s) =>
    pairs(s)
      .map(([a, b]) => {
        check(a > 0 && b > 0, "Use positive lengths.");
        return (
          "Hypotenuse " +
          round(Math.hypot(a, b)) +
          " · Area " +
          round((a * b) / 2)
        );
      })
      .join("\n"),
  [],
  "text",
  "3,4",
);
add(
  "transferTime",
  "Download time estimator",
  "Estimate seconds for each file size in decimal MB.",
  (s, p) =>
    batch(s, (x) => {
      check(x >= 0, "Use nonnegative sizes.");
      return (x * 8) / number(p.speed, 0);
    }),
  [f("speed", "Connection in Mbps", 20)],
);
add(
  "mediaSize",
  "Video file size estimator",
  "Estimate decimal MB from duration in seconds and combined bitrate.",
  (s, p) =>
    batch(s, (x) => {
      check(x >= 0, "Use positive durations.");
      return (x * number(p.bitrate, 0)) / 8;
    }),
  [f("bitrate", "Total bitrate in Mbps", 8)],
);
const date = "2026-01-05",
  day = 86400000;
function parse(s: string) {
  const d = new Date(s.trim() + "T00:00:00Z");
  check(
    /^\d{4}-\d\d-\d\d$/.test(s.trim()) &&
      Number.isFinite(+d) &&
      d.toISOString().startsWith(s.trim()),
    "Enter a calendar date as YYYY-MM-DD.",
  );
  return d;
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
add(
  "dateSpan",
  "Days between dates",
  "Compute the signed number of calendar days.",
  (s, p) => String((+parse(p.endDate) - +parse(s)) / day),
  [f("endDate", "End date", "2026-12-31")],
  "text",
  date,
);
add(
  "dateOffset",
  "Add days to a date",
  "Move forward or back by a whole number of days.",
  (s, p) =>
    iso(new Date(+parse(s) + day * number(p.days, -100000, 100000, true))),
  [f("days", "Days to add", 30)],
  "text",
  date,
);
add(
  "weekdays",
  "Weekday counter",
  "Count Monday to Friday inclusive, without holiday adjustments.",
  (s, p) => {
    const start = +parse(s),
      end = +parse(p.endDate);
    check(
      end >= start && end - start <= day * 36600,
      "Choose up to 100 years in order.",
    );
    let n = 0;
    for (let x = start; x <= end; x += day)
      if (new Date(x).getUTCDay() % 6) n++;
    return String(n);
  },
  [f("endDate", "End date", "2026-02-01")],
  "text",
  date,
);
add(
  "isoWeek",
  "ISO week number",
  "Find the ISO week and week-year of a calendar date.",
  (s) => {
    const d = parse(s);
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    const y = d.getUTCFullYear();
    return (
      y +
      "-W" +
      String(Math.ceil(((+d - Date.UTC(y, 0, 1)) / day + 1) / 7)).padStart(
        2,
        "0",
      )
    );
  },
  [],
  "text",
  date,
);
add(
  "zoneTime",
  "Time zone converter",
  "Convert a date and time with UTC offset to a named time zone.",
  (s, p) => {
    check(
      /T.*(Z|[+-]\d\d:\d\d)$/i.test(s.trim()),
      "Include a UTC offset or Z.",
    );
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: p.zone,
      dateStyle: "full",
      timeStyle: "long",
    }).format(new Date(s.trim()));
  },
  [f("zone", "IANA time zone", "Asia/Kolkata")],
  "text",
  "2026-01-05T15:00:00Z",
);
add(
  "timecode",
  "Seconds to timecode",
  "Turn elapsed seconds into hours, minutes, seconds and frames.",
  (s, p) => {
    const fps = count(p.fps, 240);
    return values(s)
      .map((x) => {
        check(x >= 0, "Use positive seconds.");
        const n = Math.round(x * fps);
        return [
          Math.floor(n / (fps * 3600)),
          Math.floor(n / (fps * 60)) % 60,
          Math.floor(n / fps) % 60,
          n % fps,
        ]
          .map((v) => String(v).padStart(2, "0"))
          .join(":");
      })
      .join("\n");
  },
  [f("fps", "Frames per second", 30)],
  "text",
  "3725.5",
);
