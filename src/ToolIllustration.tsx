import type { LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import parts from "./paper-parts.svg";

// Short examples are part of the artwork. Each one shows the operation or
// its output, so the pictured content doesn't depend on catalogue order.
const samples: Record<string, string> = {
  textStats: "123",
  wordFrequency: "× 3",
  letterFrequency: "A × 4",
  phraseFrequency: "abc abc",
  readingTime: "3 min",
  sentenceLengths: "12 w",
  longWords: "longest",
  initials: "AB",
  textCase: "Aa",
  diacritics: "é → e",
  unicodeNormalize: "ñ",
  plainQuotes: "“ ”",
  stripInvisible: "A␣B",
  removeEmoji: ": )",
  stripPunctuation: "! ? ,",
  numbersOnly: "123",
  cleanSpace: "A  B",
  expandTabs: "↹",
  emptyLines: "¶",
  hardWrap: "↵",
  unwrap: "abc…",
  lineEnding: "LF",
  dehyphen: "a-b",
  dedupeLines: "A A B",
  repeatedLines: "A A",
  lineSort: "A→Z",
  lineReverse: "3 2 1",
  lineNumbers: "1 2 3",
  stripBullets: "•  •  •",
  pickLines: "2–4",
  nthLines: "1 3 5",
  lineFilter: "abc",
  prefixLines: "+ abc",
  literalReplace: "a → b",
  splitList: "a,b,c",
  joinList: "a + b",
  reverseText: "cba",
  truncateText: "Ab…",
  chunkText: "ab | cd",
  sentenceList: "Abc.",
  wordList: "abc",
  acrostic: "ABC",
  extractEmails: "@",
  extractLinks: "https",
  hashtags: "#",
  extractQuotes: "“ ”",
  markdownTasks: "[x]",
  htmlParagraphs: "<p>",
  outline: "H1",
  vtt: "VTT",
  transcript: "SRT",
  base64Text: "64",
  hexBytes: "0xFF",
  binaryBytes: "0101",
  decimalBytes: "255",
  codePoints: "U+41",
  byteCount: "8 B",
  stringLiteral: '"abc"',
  escapeHTML: "&lt;",
  escapeRegex: ".*",
  slugify: "a-b",
  identifier: "aB",
  inspectUrl: "https",
  cleanUrl: "?utm",
  campaign: "UTM",
  resolveUrl: "../",
  queryJson: "?q=",
  jsonQuery: "?id",
  urlListXml: "XML",
  htmlLinks: "<a>",
  markdownLinks: "[ ]( )",
  jsonKeySort: "A→Z",
  jsonPointer: "/id",
  jsonFlatten: "a.b",
  jsonKeys: "key",
  jsonTypes: "TS",
  jsonProject: "{x}",
  jsonSort: "1→9",
  jsonIndex: "id:",
  jsonLines: "{ }↵",
  parseNdjson: "[{}]",
  jsonRemoveNull: "null",
  jsonStringList: "[ ]",
  dotenv: ".env",
  cssTokens: "--x",
  colorTokens: "#fc0",
  robots: "Bot",
  gitIgnore: ".git",
  numberBase: "2→16",
  semver: "1.2.0",
  cssRem: "rem",
  jsonFormat: "{ }",
  jsonCsv: "{ }",
  urlCodec: "%20",
  regex: ".*?",
  minify: "</>",
  uuid: "UUID",
  timestamp: "Unix",
  base64: "64",
  from64: "PNG",
  svgOpt: "SVG",
  unitLength: "cm",
  unitArea: "m²",
  unitVolume: "mL",
  unitMass: "kg",
  unitSpeed: "km/h",
  unitDuration: "min",
  unitAngle: "45°",
  unitPressure: "psi",
  unitEnergy: "kJ",
  unitPower: "kW",
  unitFrequency: "Hz",
  unitForce: "N",
  unitDensity: "g/L",
  unitTorque: "N·m",
  unitAcceleration: "m/s²",
  unitStorage: "GB",
  unitBandwidth: "Mb/s",
  unitTypography: "pt",
  unitTemperature: "°C",
  unitFueleconomy: "mpg",
  describeNumbers: "x̄",
  percentile: "P90",
  stdDev: "σ",
  movingAverage: "MA",
  minMax: "0–1",
  weightedMean: "x̄",
  linearFit: "y=mx",
  percentChange: "%",
  proportion: "x:y",
  simplifyRatio: "3:2",
  commonMultiple: "LCM",
  romanNumerals: "XIV",
  scientific: "10ⁿ",
  roundList: "1.2",
  quadratic: "x²",
  hypotenuse: "c²",
  transferTime: "MB/s",
  mediaSize: "MB",
  dateSpan: "1–7",
  dateOffset: "+7",
  weekdays: "M–F",
  isoWeek: "W12",
  zoneTime: "UTC",
  timecode: "0:24",
};
const charts = new Set(
  "wordFrequency letterFrequency phraseFrequency sentenceLengths csvChart csvProfile csvOutliers csvRank csvCounts csvRunning describeNumbers percentile stdDev movingAverage linearFit histogram".split(
    " ",
  ),
);
const warm = "#f25537",
  blue = "#3855ce",
  teal = "#008365",
  purple = "#7e46cc";
function chip(text: string, color: string, x = 0, y = 0) {
  const font = Math.min(23, 78 / Math.max(text.length, 1));
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={font}
      fontWeight="800"
      fill={color}
      letterSpacing="-.6"
    >
      {text}
    </text>
  );
}
function art(shape: string, x = 0, y = 0, r = 0, z = 1) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${z})`}>
      <use
        href={parts + "#" + shape}
        style={{ "--move": "translateY(-4px) rotate(-4deg)" } as CSSProperties}
      />
    </g>
  );
}
function Chart({ id }: { id: string }) {
  const line = ["linearFit", "movingAverage", "csvRunning"].includes(id);
  const list = [
    "wordFrequency",
    "phraseFrequency",
    "letterFrequency",
    "sentenceLengths",
    "csvRank",
  ].includes(id);
  return (
    <g transform="translate(-6 -3) rotate(-6)">
      {line ? (
        <>
          <rect x="-38" y="-30" width="76" height="58" rx="9" fill="white" />
          <path
            d="M-32 16 -17 2 -4 6 14 -10 30 -21"
            stroke={id === "csvRunning" ? teal : blue}
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="30" cy="-21" r="6" fill="#ffb13b" />
        </>
      ) : list ? (
        <>
          {[70, 52, 31].map((width, i) => (
            <rect
              key={i}
              x="-38"
              y={i * 21 - 30}
              width={width}
              height="15"
              rx="5"
              fill={["#4e6ee9", "#809afa", "#bccaff"][i]}
            />
          ))}
          {chip(samples[id] || "#1", "#172774", 5, -2)}
        </>
      ) : (
        <>
          {[26, 45, 66, 38].map((height, i) => (
            <rect
              key={i}
              x={i * 20 - 38}
              y={29 - height}
              width="16"
              height={height}
              rx="4"
              fill={["#f29f49", "#ed5776", "#8264de", "#55b5ed"][i]}
            />
          ))}
        </>
      )}
    </g>
  );
}
function Table({ id }: { id: string }) {
  if (id === "csvFilter")
    return (
      <g transform="rotate(-8)">
        <path d="M-45 -27H35L4 7V23L-14 32V7Z" fill="#209f76" />
        {["#44d29c", "#ffc960", "#31b8c4"].map((fill, i) => (
          <circle key={fill} cx={i * 23 - 27} cy="-30" r="8" fill={fill} />
        ))}
        <circle cx="-6" cy="38" r="5" fill="#44d29c" />
      </g>
    );
  if (id === "csvDuplicates" || id === "csvUnique")
    return (
      <>
        {art("table", -18, -6, -15, 0.8)}
        {art("table", 4, -1, 9, 0.8)}
      </>
    );
  if (id === "csvTranspose")
    return (
      <g transform="translate(-7 -5)">
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect
              x={-40 + i * 20}
              y="-30"
              width="18"
              height="16"
              rx="3"
              fill={teal}
            />
            <rect
              x="-40"
              y={-30 + i * 18}
              width="18"
              height="16"
              rx="3"
              fill={i ? "#45caa3" : teal}
            />
          </g>
        ))}
        <path
          d="M20 -7Q21 20 -9 20L1 10M-9 20L1 30"
          stroke={teal}
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  const column = /Column|Rename|Forward|Mask|Rank/.test(id);
  const blank = /Empty|Missing|Fill/.test(id);
  const split = /Split|Transpose|Join|Unpivot/.test(id);
  return (
    <g transform={split ? "rotate(6)" : "rotate(-7)"}>
      <rect x="-46" y="-32" width="82" height="60" rx="6" fill="white" />
      <path
        d="M-40 -25H30"
        stroke={teal}
        strokeWidth="8"
        strokeLinecap="round"
      />
      {[0, 1, 2].map((y) => (
        <g key={y} transform={`translate(0 ${y * 14 - 17})`}>
          <rect
            x="-41"
            width="72"
            height="11"
            rx="2"
            fill={!column && y === 1 ? "#76d6ae" : "#e3f6f0"}
          />
          <rect
            x="-16"
            width="22"
            height="11"
            rx="2"
            fill={
              blank && y === 1
                ? "white"
                : column
                  ? "#48c791"
                  : split
                    ? "#ffcb67"
                    : "#a3dfd3"
            }
          />
        </g>
      ))}
      {split && (
        <path
          d="M-18 -19V26"
          stroke={teal}
          strokeDasharray="4 3"
          strokeWidth="2"
        />
      )}
    </g>
  );
}
function Code({ id }: { id: string }) {
  if (id === "binaryBytes" || id === "hexBytes") {
    const hex = id === "hexBytes";
    return (
      <g transform={hex ? "rotate(9)" : "rotate(-8)"}>
        {hex ? (
          <path d="M-26 -40H14L35 -4L14 32H-26L-47 -4Z" fill="#723de2" />
        ) : (
          <rect x="-46" y="-38" width="77" height="68" rx="11" fill="#133c46" />
        )}
        {chip(hex ? "0x" : "1010", hex ? "#e5d4ff" : "#80dabc", -10, -19)}
        {chip(hex ? "FF" : "0101", "white", -11, 4)}
      </g>
    );
  }
  if (id === "decimalBytes" || id === "numberBase")
    return (
      <g transform="rotate(8)">
        <rect x="-49" y="-32" width="86" height="53" rx="7" fill="#303460" />
        {Array.from(samples[id] === "255" ? "255" : "2→F").map((n, i) => (
          <g key={i}>
            <rect
              x={-44 + i * 26}
              y="-26"
              width="23"
              height="38"
              rx="4"
              fill="#fafbff"
            />
            {chip(n, blue, i * 26 - 33, -8)}
          </g>
        ))}
      </g>
    );
  if (id === "codePoints" || id === "identifier")
    return (
      <g transform="rotate(-8)">
        <rect x="-39" y="-41" width="62" height="73" rx="8" fill="#fafaff" />
        <text
          x="-9"
          y="-4"
          fill="#3b409e"
          fontFamily="Georgia,serif"
          fontSize="38"
          fontWeight="700"
          textAnchor="middle"
        >
          {id === "codePoints" ? "A" : "aB"}
        </text>
        <g transform="scale(.65)">
          {chip(id === "codePoints" ? "U+0041" : "camel", blue, -18, 17)}
        </g>
      </g>
    );
  if (id === "byteCount" || id === "unitStorage")
    return (
      <>
        {art("box", -10, -4, -9, 1)}
        {chip(samples[id], "white", -13, 3)}
      </>
    );
  if (id === "stringLiteral" || id === "slugify" || id === "semver")
    return (
      <g transform="rotate(-13)">
        <path
          d="M-47 -12L-28 -29H29Q35 -29 35 -22V11Q35 17 29 17H-28L-47 0Z"
          fill={id === "stringLiteral" ? "#ffca52" : "#5b52d5"}
        />
        <circle cx="-35" cy="-6" r="4" fill="white" />
        <g transform="scale(.76)">
          {chip(
            samples[id],
            id === "stringLiteral" ? "#422d22" : "white",
            0,
            -9,
          )}
        </g>
      </g>
    );
  if (id === "escapeHTML" || id === "escapeRegex")
    return (
      <g transform="rotate(6)">
        <path
          d="M-40 -31Q-5 -30 -5 -42Q-5 -30 30 -31V-1Q30 17 -5 36Q-40 17 -40 -1Z"
          fill={id === "escapeHTML" ? "#ed6439" : "#3269e1"}
        />
        {chip(samples[id], "white", -6, -8)}
      </g>
    );

  if (
    [
      "jsonIndex",
      "jsonPointer",
      "jsonFlatten",
      "jsonProject",
      "jsonKeys",
      "jsonTypes",
    ].includes(id)
  )
    return (
      <g transform="rotate(-6)">
        <path
          d="M-5 -18V-3M-37 15V-3H27V15M-5 -3V15"
          fill="none"
          stroke={purple}
          strokeWidth="5"
        />
        <rect x="-32" y="-42" width="54" height="30" rx="9" fill="#463288" />
        {chip(samples[id], "white", -5, -28)}
        {["#ffa96e", "#ad8aff", "#639bff"].map((fill, i) => (
          <rect
            key={fill}
            x={i * 32 - 49}
            y="8"
            width="24"
            height="22"
            rx="6"
            fill={fill}
          />
        ))}
      </g>
    );
  if (
    [
      "inspectUrl",
      "resolveUrl",
      "htmlLinks",
      "markdownLinks",
      "urlListXml",
    ].includes(id)
  )
    return (
      <g transform="rotate(-12)">
        {[-19, 13].map((x, i) => (
          <rect
            key={x}
            x={x - 25}
            y="-27"
            width="50"
            height="31"
            rx="15"
            fill="none"
            stroke={i ? "#7c5be7" : "#308bf0"}
            strokeWidth="10"
          />
        ))}
        {chip(samples[id], blue, -16, 24)}
      </g>
    );
  if (id === "colorTokens" || id === "cssTokens")
    return (
      <g transform="rotate(-7)">
        <rect x="-45" y="-36" width="80" height="66" rx="9" fill="#242342" />
        {["#ffc822", "#fb628c", "#9b84ff", "#4ddbc8"].map((fill, i) => (
          <circle key={fill} cx={i * 17 - 30} cy="-18" r="7" fill={fill} />
        ))}
        {chip(samples[id], "white", -10, 9)}
      </g>
    );
  const isJson = id.startsWith("json"),
    link = /Url|url|Links|campaign/.test(id);
  return (
    <g transform={isJson ? "rotate(6)" : "rotate(-6)"}>
      <rect
        x="-46"
        y="-32"
        width="83"
        height="60"
        rx="9"
        fill={link ? "#fff" : isJson ? "#352167" : "#182445"}
      />
      <path
        d="M-39 -13 H30"
        stroke={link ? "#dadff5" : "#ffffff3d"}
        strokeWidth="1.4"
      />
      {["#ff6a62", "#ffca54", "#51d69d"].map((fill, i) => (
        <circle key={fill} cx={-36 + i * 9} cy="-22" r="3" fill={fill} />
      ))}
      {chip(
        samples[id] || "</>",
        link ? blue : isJson ? "#f7c4ff" : "#79f0d5",
        -10,
        0,
      )}
    </g>
  );
}
function TypeCard({ id }: { id: string }) {
  if (id === "readingTime")
    return (
      <g transform="rotate(-8)">
        <circle
          cx="-8"
          cy="-4"
          r="34"
          stroke="#5074e9"
          strokeWidth="6"
          fill="white"
        />
        <path
          d="M-8 -28V-5L7 -14"
          stroke="#262b48"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <g transform="scale(.65)">{chip(samples[id], blue, -17, 14)}</g>
      </g>
    );
  if (id === "extractEmails")
    return (
      <g transform="rotate(-10)">
        <rect x="-48" y="-31" width="80" height="55" rx="5" fill="#90bfff" />
        <path d="M-48 -30L-8 2L32 -30" fill="white" />
        {chip("@", blue, -9, -17)}
      </g>
    );
  if (
    id === "stripPunctuation" ||
    id === "removeEmoji" ||
    id === "stripInvisible"
  )
    return (
      <g transform="rotate(-6)">
        <circle
          cx="-7"
          cy="-6"
          r="35"
          fill="#fff"
          stroke="#fa7055"
          strokeWidth="5"
        />
        {chip(samples[id], "#3b376a", -10, -5)}
        <path d="M-32 -30L15 18" stroke="#fa7055" strokeWidth="4" />
      </g>
    );

  const list = /[Ll]ine|List|Bullets|dedupe|Tasks/.test(id),
    quote = /Quote|initials|Case|hashtags|extractEmails/.test(id);
  return (
    <g transform={quote ? "rotate(6)" : "rotate(-8)"}>
      {list && (
        <rect
          x="-40"
          y="-32"
          width="69"
          height="72"
          rx="5"
          transform="rotate(-11)"
          fill="#adc5fe"
        />
      )}
      <rect
        x="-40"
        y="-38"
        width="70"
        height="72"
        rx={quote ? 15 : 6}
        fill={quote ? "#435adb" : "#fff"}
      />
      {quote ? null : (
        <path
          d="M-31 -26H19 M-31 14H14 M-31 23H-7"
          stroke="#c7d4f8"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
      {!list && !quote && (
        <path d="M-35 -7L23 -10L24 4L-35 6Z" fill="#ffeb55" />
      )}
      {chip(
        samples[id],
        quote ? "#fff" : list ? blue : "#131b38",
        -6,
        quote ? -4 : -6,
      )}
    </g>
  );
}
function Unit({ id, Icon }: { id: string; Icon: LucideIcon }) {
  const date = /date|weekdays|isoWeek/.test(id);
  const measure = /Length|Typography|Angle|Area|hypotenuse/.test(id);
  const dial = /Speed|Pressure|Acceleration|Duration|zoneTime/.test(id);
  if (date)
    return (
      <g transform="rotate(-8)">
        <rect x="-35" y="-34" width="70" height="68" rx="11" fill="white" />
        <path
          d="M-35 -14V-24Q-35 -34 -24 -34H24Q35 -34 35 -24V-14Z"
          fill="#fe5b54"
        />
        {chip(samples[id], "#161724", 0, 8)}
      </g>
    );
  if (measure)
    return (
      <g transform="rotate(-24)">
        <rect x="-45" y="-17" width="90" height="37" rx="6" fill="#ffc148" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={`M${i * 7 - 39} -17v${i % 3 ? 6 : 11}`}
            stroke="#864a12"
            strokeWidth="2"
          />
        ))}
        {chip(samples[id], "#75401c", -5, 6)}
      </g>
    );
  return (
    <g transform={dial ? "rotate(-9)" : "rotate(6)"}>
      {dial ? (
        <circle r="37" fill="#31345c" stroke="#b0b5f1" strokeWidth="5" />
      ) : (
        <rect
          x="-33"
          y="-39"
          width="66"
          height="78"
          rx="13"
          fill={id.startsWith("unit") ? purple : "#342463"}
        />
      )}
      <Icon
        x="-19"
        y="-32"
        width="38"
        height="38"
        strokeWidth={2}
        color="white"
      />
      {chip(samples[id], "#ffeb88", 0, 19)}
    </g>
  );
}
function Photo({ id }: { id: string }) {
  const hues: Record<string, string[]> = {
    monochrome: ["#d4d4da", "#888793", "#40404d"],
    sepia: ["#ffe2bc", "#cc8d56", "#7f4932"],
    duotone: ["#fecf99", "#b76890", "#352672"],
    poster: ["#ff98c3", "#c63392", "#561568"],
    invert: ["#091b49", "#fa9560", "#ffe498"],
    edgeMap: ["#151725", "#acfff3", "#f6fdff"],
    solarize: ["#520c69", "#ffbf34", "#1580dd"],
    swapColor: ["#d9c8fb", "#f36e87", "#c1215d"],
  };
  const [sky, mid, land] = hues[id] || ["#adcefb", "#658ce6", "#3456bf"];
  const round = id === "roundImage" ? 20 : 1;
  return (
    <g transform="translate(-6 -3) rotate(-7)">
      {id === "imageShadow" && (
        <rect x="-32" y="-22" width="75" height="62" rx="3" fill="#222036aa" />
      )}
      <g opacity={id === "imageOpacity" ? 0.48 : 1}>
        <rect
          x="-40"
          y="-33"
          width="76"
          height="62"
          rx={round}
          fill={sky}
          stroke="white"
          strokeWidth="5"
        />
        <circle
          cx="15"
          cy="-15"
          r="9"
          fill={id === "invert" ? "#172343" : "#fff9e4"}
        />
        <path d="M-37 7L-14 -16L7 4L16 -2L33 13V24H-37Z" fill={mid} />
        <path d="M-36 14L-18 5L0 14L16 6L32 16V24H-36Z" fill={land} />
        {["overlayGrid", "tiles", "tilePattern"].includes(id) && (
          <path
            d="M-16 -32V28M10 -32V28M-39 -12H35M-39 8H35"
            stroke="#fff"
            strokeWidth="2"
          />
        )}
        {id === "reflection" && (
          <path d="M-37 31H29L3 39L-16 42Z" fill="#7aa2ff" />
        )}
      </g>
    </g>
  );
}
function Palette({ id }: { id: string }) {
  const strips = [
    "tintScale",
    "cssPalette",
    "swatchSheet",
    "gradientCss",
  ].includes(id);
  if (strips)
    return (
      <g transform="rotate(-12)">
        {(id === "tintScale"
          ? ["#edf2ff", "#c0d4ff", "#7199ec", "#324dc0", "#233287"]
          : ["#fa627c", "#ffac46", "#f9e369", "#48d9ae", "#5975ee"]
        ).map((fill, i) => (
          <rect
            key={fill}
            x={i * 16 - 44}
            y="-27"
            width="17"
            height="54"
            fill={fill}
          />
        ))}
      </g>
    );
  if (id === "contrastRatio" || id === "contrastGrid")
    return (
      <g transform="rotate(-9)">
        <rect x="-45" y="-29" width="76" height="52" rx="9" fill="#101322" />
        {chip("Aa", "white", -12, -3)}
      </g>
    );
  return (
    <g transform="translate(-6 -6)">
      <circle cx="-13" cy="-10" r="23" fill="#ff5268" />
      <circle cx="14" cy="-10" r="23" fill="#4983ff" opacity=".9" />
      <circle cy="12" r="23" fill="#ffdf40" opacity=".9" />
    </g>
  );
}
function Screenshot() {
  return (
    <g transform="rotate(-6)">
      <rect x="-48" y="-33" width="96" height="66" rx="10" fill="#9590ff" />
      <rect x="-40" y="-26" width="80" height="52" rx="6" fill="#20233a" />
      <path
        d="M-31 -14h18m6 0h17M-31 -4h9"
        stroke="#7cdeff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M-15 -4h27m-40 10h30"
        stroke="#fba3ce"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M-10 12L34 9L31 22H-9Z" fill="#ffeb55" />
      <path
        d="M44 -35Q24 -33 14 -19L13 -29 M14 -19L25 -20"
        stroke="white"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}
function DocumentArt({ id }: { id: string }) {
  if (id === "booklet")
    return (
      <g transform="rotate(-8)">
        <path
          d="M-48 -29Q-24 -38 -4 -26Q19 -38 40 -29V29Q18 21 -4 34Q-25 21 -48 29Z"
          fill="white"
          stroke="#ff8980"
          strokeWidth="4"
        />
        <path d="M-4 -26V33" stroke="#d6b2b2" strokeWidth="3" />
        {[-16, -6, 4, 14].map((y) => (
          <path
            key={y}
            d={`M-40 ${y}l26 2m20 0l26 -2`}
            stroke="#e4a4a1"
            strokeWidth="4"
          />
        ))}
      </g>
    );
  const pair =
    /Interleave|Parity|Duplex|compare|Compare|Blank|Divider|nup|booklet/.test(
      id,
    );
  const form = /Form|Field|Readonly|fill/.test(id);
  return (
    <g>
      {pair && art("red-page", -20, 1, -16, 0.9)}
      {art(form ? "signed" : "pdf", pair ? 5 : -6, -4, pair ? 8 : -8, 0.95)}
      {id === "redact" && (
        <path d="M-22 2L7 -2M-20 13L16 8" stroke="#1b1826" strokeWidth="6" />
      )}
      {id === "pdfTabs" && (
        <path d="M7 -39H20V-12L14 -18L7 -12Z" fill="#ffcd3d" />
      )}
      {id === "pdfOutlineFrame" && (
        <rect
          x="-30"
          y="-35"
          width="46"
          height="59"
          fill="none"
          transform="rotate(-8)"
          stroke={warm}
          strokeWidth="2"
        />
      )}
      {["pdfUncrop", "pdfMargins", "pdfCrop", "pageSize"].includes(id) &&
        art("brackets", -5, -5, 0, 0.85)}
    </g>
  );
}
function Motif({ id, group, shape, Icon }: Props) {
  if (id === "pdfKeyword")
    return (
      <>
        {art("pdf", -6, -3, -6, 0.95)}
        <path d="M-30 4L12 0" stroke="#ffdb4a" strokeWidth="7" />
        {art("lens", -13, 4, -8, 0.56)}
      </>
    );
  if (id === "mockup")
    return (
      <g transform="translate(-6 -5) rotate(-5)">
        <rect x="-42" y="-31" width="84" height="59" rx="6" fill="#273248" />
        {art("snapshot", 0, -3, 0, 0.71)}
        <rect x="-47" y="26" width="94" height="6" rx="3" fill="#ced4ed" />
      </g>
    );
  if (id === "beautify")
    return (
      <g transform="rotate(6)">
        <rect x="-46" y="-40" width="84" height="72" rx="9" fill="#b99bf5" />
        {art("postcard", -4, -4, 0, 0.74)}
        {art("star", -33, -31, -8, 0.35)}
      </g>
    );
  if (id === "mosaic")
    return (
      <>
        {art("snapshot", -7, -5, 0, 1)}
        {Array.from({ length: 24 }, (_, i) => (
          <rect
            key={i}
            x={-36 + (i % 6) * 9}
            y={-21 + Math.floor(i / 6) * 9}
            width="9.2"
            height="9.2"
            fill={
              ["#364395", "#9fc7fd", "#fbdea1", "#5e89df", "#6985bd"][
                (i * 3) % 5
              ]
            }
          />
        ))}
      </>
    );
  if (id === "fileSizes")
    return (
      <>
        <Chart id={id} />
        {chip("MB", teal, -16, -26)}
      </>
    );
  if (id === "zipExplorer")
    return (
      <>
        {art("folder", -8, -3, -8, 0.94)}
        {art("zipper", -8, -5, -8, 0.9)}
        {art("lens", -17, 4, -10, 0.55)}
      </>
    );
  if (id === "folderTree")
    return (
      <>
        <path
          d="M-29 -28v48h26M-29 -5h26"
          stroke={blue}
          strokeWidth="4"
          strokeLinejoin="round"
          fill="none"
        />
        {art("folder", -27, -31, 0, 0.4)}
        {art("folder", 0, -7, 0, 0.36)}
        {art("folder", 0, 19, 0, 0.36)}
      </>
    );
  if (id === "versions")
    return (
      <>
        <path
          d="M-30 -4H-9V-29H14M-9 -4v24h23"
          stroke={purple}
          strokeWidth="4"
          fill="none"
          strokeLinejoin="round"
        />
        {art("snapshot", -30, -5, -9, 0.5)}
        {art("postcard", 20, -29, 7, 0.42)}
        {art("snapshot", 20, 19, 4, 0.42)}
      </>
    );
  if (id === "silence")
    return (
      <g transform="translate(-6 -4) rotate(-7)">
        <rect x="-43" y="-30" width="86" height="60" rx="10" fill="white" />
        <path
          stroke={purple}
          strokeWidth="4"
          strokeLinecap="round"
          d="M-36 -6v12m6 -19v26m6 -33v40m6 -30v20m6 -15v10m24 -10v10m6 -16v22m6 -28v34m6 -30v26m6 -18v10"
        />
        <path d="M-8 0H8" stroke={blue} strokeDasharray="3 2" strokeWidth="3" />
      </g>
    );
  if (id === "photoSheet")
    return (
      <g transform="rotate(-7)">
        <rect x="-39" y="-43" width="66" height="83" fill="white" />
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i}>
            {art(
              i % 3 ? "snapshot" : "postcard",
              i % 2 ? 9 : -21,
              Math.floor(i / 2) * 26 - 28,
              0,
              0.36,
            )}
          </g>
        ))}
      </g>
    );
  if (id === "tiles")
    return (
      <>
        <Photo id={id} />
        {art("snips", -19, -12, -12, 0.65)}
      </>
    );
  if (id === "vExtractSub")
    return (
      <>
        {art("strip", -10, -10, -9, 0.92)}
        <g transform="translate(-9 9) rotate(6)">
          <rect x="-35" y="-20" width="61" height="40" rx="6" fill="white" />
          {chip("SRT", purple, -6, -4)}
          <path d="M-25 11H12" stroke="#bdabe8" strokeWidth="3" />
        </g>
      </>
    );
  if (id === "screenshot") return <Screenshot />;
  if (charts.has(id)) return <Chart id={id} />;
  if (group === "Text") return <TypeCard id={id} />;
  if (group === "Developer" || (samples[id] && group !== "Calculators"))
    return <Code id={id} />;
  if (group === "Calculators") return <Unit id={id} Icon={Icon} />;
  if (
    group === "Data" ||
    ["csvJson", "jsonCsv", "csvExcel", "excelCsv", "sheetViewer"].includes(id)
  )
    return <Table id={id} />;
  if (group === "PDFs") return <DocumentArt id={id} />;
  if (
    [
      "typeScale",
      "responsiveType",
      "aspectFit",
      "gridLayout",
      "screenDensity",
      "printPixels",
    ].includes(id)
  ) {
    return (
      <g transform="rotate(-5)">
        <rect x="-45" y="-33" width="80" height="53" rx="6" fill="#212646" />
        <path
          d="M-17 29H7M-5 20V30"
          stroke="#9098b9"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {chip(
          (
            {
              typeScale: "Aa",
              responsiveType: "Tt",
              aspectFit: "16:9",
              gridLayout: "▥",
              screenDensity: "PPI",
              printPixels: "DPI",
            } as Record<string, string>
          )[id],
          "white",
          -6,
          -6,
        )}
      </g>
    );
  }
  if (
    group === "Design" ||
    [
      "palette",
      "sample",
      "gradient",
      "cmyk",
      "colorTokens",
      "profile",
      "swapChannels",
      "channel",
    ].includes(id)
  )
    return <Palette id={id} />;
  if (
    [
      "collage",
      "sprite",
      "carousel",
      "responsive",
      "appIcons",
      "stitch",
      "printSheet",
      "videoSheet",
      "compareImages",
    ].includes(id)
  ) {
    const stack = ["responsive", "stitch", "compareImages"].includes(id);
    return stack ? (
      <>
        {art("postcard", -15, -5, -14, 0.84)}
        {art("snapshot", 8, 0, 8, 0.9)}
      </>
    ) : (
      <>
        {[-24, 12].flatMap((x) =>
          [-21, 9].map((y) => (
            <g key={x + ":" + y}>
              {art(x === y + 3 ? "postcard" : "snapshot", x, y, 0, 0.45)}
            </g>
          )),
        )}
      </>
    );
  }
  if (shape === "Images" || ["tiles", "invert", "padding"].includes(id))
    return <Photo id={id} />;
  if (group === "Audio")
    return (
      <>
        {art(id === "aWave" || id === "aEq" ? "wave" : "disc", -10, -4, -7, 1)}
        {id !== "aWave" && art("note", 15, -16, 10, 0.72)}
      </>
    );
  if (group === "Videos")
    return (
      <>
        {art(/Sub|Mark/.test(id) ? "movie" : "strip", -5, -3, -8, 0.95)}
        {art(/Mix|Replace/.test(id) ? "note" : "play", -6, -4, 0, 0.65)}
      </>
    );
  if (group === "GIFs")
    return (
      <>
        {art("pink-frame", -13, -3, -14, 0.88)}
        {art("pink-frame", 5, -4, 7, 0.86)}
        {chip(
          id === "gWebp" || id === "makeWebp"
            ? "WebP"
            : id === "makeApng"
              ? "APNG"
              : "GIF",
          "#931f63",
          -4,
          -7,
        )}
      </>
    );
  return art(shape, -6, -3, -10, 0.95);
}
type Props = { id: string; group: string; shape: string; Icon: LucideIcon };
export function ToolIllustration(props: Props) {
  const { id, group, Icon } = props;
  const color =
    (
      {
        Text: blue,
        Developer: "#5554be",
        Calculators: purple,
        Images: "#2873b5",
        Design: "#d92e75",
        PDFs: "#cf3434",
        Videos: "#7444bd",
        Audio: "#027e89",
        GIFs: "#dc2a6e",
        Data: teal,
      } as Record<string, string>
    )[group] || blue;
  const selfContained =
    id === "screenshot" ||
    (group === "Calculators" &&
      !charts.has(id) &&
      !/date|weekdays|isoWeek|Length|Typography|Angle|Area|hypotenuse/.test(
        id,
      ));
  const format: Record<string, string> = {
    csvTsv: "TSV",
    tsvCsv: "CSV",
    csvSemicolon: " ; ",
    csvMarkdown: "MD",
    csvHtml: "HTML",
    csvXml: "XML",
    csvArray: "JSON",
    csvExcel: "XLSX",
    excelCsv: "CSV",
    csvJson: "JSON",
    jsonCsv: "CSV",
    mdPDF: "PDF",
    htmlPDF: "PDF",
    htmlImage: "PNG",
    slides: "PPT",
  };
  return (
    <div
      className="art paper-scene concept-art"
      data-motion={id}
      aria-hidden="true"
    >
      <svg viewBox="-60 -48 120 96" focusable="false">
        <g className="motif">
          <Motif {...props} />
        </g>
        {!selfContained && (
          <g transform="translate(25 20)">
            <g className="action-stamp">
              {format[id] ? (
                <>
                  <rect
                    x="-26"
                    y="-13"
                    width="52"
                    height="26"
                    rx="7"
                    fill={color}
                  />
                  <text
                    textAnchor="middle"
                    y="5"
                    fontSize="14"
                    fontWeight="800"
                    fill="white"
                  >
                    {format[id]}
                  </text>
                </>
              ) : (
                <>
                  <rect
                    x="-19"
                    y="-19"
                    width="38"
                    height="38"
                    rx={charts.has(id) || group === "Calculators" ? 19 : 11}
                    fill="white"
                  />
                  <Icon
                    x="-12"
                    y="-12"
                    width="24"
                    height="24"
                    strokeWidth="2.3"
                    color={color}
                  />
                </>
              )}
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}
