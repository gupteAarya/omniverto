import { templates, type Template } from "./model";

function Miniature({ name }: { name: Template }) {
  const code = name === "Code",
    raw = name === "Raw",
    simple = raw || name === "Frame";
  const instagram = name === "Instagram",
    yt = name === "YouTube",
    facebook = name === "Facebook";
  const color = instagram
    ? "#e53b76"
    : yt
      ? "#ff3131"
      : facebook
        ? "#2879f8"
        : "#1a1c22";
  const photo = (
    <>
      <rect width="56" height="34" fill="#acdfff" />
      <circle cx="42" cy="10" r="5" fill="#fff7b8" />
      <path d="M0 27L18 10L38 27L47 19L56 26V34H0Z" fill="#5697eb" />
      <path d="M0 30L11 20L26 31L36 24L56 34H0Z" fill="#4153bd" />
    </>
  );
  return (
    <svg viewBox="0 0 72 46" aria-hidden="true">
      {simple ? (
        <g transform={raw ? "translate(0 1) scale(1.29)" : "translate(8 6)"}>
          {photo}
        </g>
      ) : code ? (
        <g>
          <rect x="7" y="5" width="58" height="36" rx="4" fill="#17192c" />
          {["#ff7558", "#ffd248", "#40db9e"].map((fill, i) => (
            <circle key={i} cx={13 + i * 5} cy="10" r="1.45" fill={fill} />
          ))}
          <path
            d="M14 17h10m4 0h16m-25 6h6m4 0h7m-17 6h14m-19 6h8"
            stroke="#c39aff"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M49 17h5m-12 6h10m-13 6h8"
            stroke="#6ce6e9"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g
          transform={
            instagram ? "translate(8 0) scale(.78 1)" : "translate(0 0)"
          }
        >
          <rect x="9" y="3" width="54" height="40" rx="4" fill="white" />
          <g transform={yt ? "translate(0 27)" : undefined}>
            <circle cx="16" cy="10" r="3.5" fill={color} />
            <rect x="22" y="8" width="19" height="2.4" rx="1" fill="#242636" />
            <rect
              x="22"
              y="12"
              width="12"
              height="1.4"
              rx=".7"
              fill="#959bab"
            />
          </g>
          <g
            transform={
              yt
                ? "translate(12 6) scale(.86 .72)"
                : instagram
                  ? "translate(9 16) scale(.965 .58)"
                  : "translate(13 17) scale(.82 .44)"
            }
          >
            {photo}
          </g>
          {!yt && (
            <path
              d="M15 39h2m4 0h2m4 0h2m24 0h3"
              stroke={color}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          )}
          {yt && <path d="M32 12l10 6-10 6Z" fill="white" />}
        </g>
      )}
    </svg>
  );
}
export function TemplateStrip({
  value,
  choose,
}: {
  value: Template;
  choose: (name: Template) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Screenshot templates"
      className="shot-templates"
    >
      {templates.map((name) => (
        <button
          key={name}
          type="button"
          title={name === "X" ? "X / Twitter" : name}
          aria-pressed={name === value}
          onClick={() => choose(name)}
        >
          <Miniature name={name} />
          {name}
        </button>
      ))}
    </div>
  );
}
