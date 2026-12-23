// One small icon set, drawn at a 20 px grid with a 2 px stroke. Always next to a word, never alone.
const box = { width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const Struck = () => (
  <svg {...box}>
    <circle cx="10" cy="10" r="7.5" />
    <path d="M4.8 15.2 15.2 4.8" />
  </svg>
);
export const Query = () => (
  <svg {...box}>
    <circle cx="10" cy="10" r="7.5" />
    <path d="M7.9 8a2.2 2.2 0 1 1 3.2 2c-.8.4-1.1.8-1.1 1.6M10 14.2v.1" />
  </svg>
);
export const Fine = () => (
  <svg {...box}>
    <circle cx="10" cy="10" r="7.5" />
    <path d="m6.7 10.3 2.3 2.3 4.4-5" />
  </svg>
);

export type Level = "high" | "medium" | "info" | "ok";

// Severity in words, a shape and a colour, so it never relies on colour alone.
export function Status({ level, children }: { level: Level; children: React.ReactNode }) {
  return (
    <span className={`status ${level}`}>
      {level === "high" ? <Struck /> : level === "ok" ? <Fine /> : <Query />}
      {children}
    </span>
  );
}
