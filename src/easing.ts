export type Bezier = readonly [number, number, number, number];

const EASE: Bezier = [0.25, 0.1, 0.25, 1];

const NAMED: Record<string, Bezier> = {
  "ease": EASE,
  "linear": [0, 0, 1, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};

/** CSS timing function -> bezier control points. Falls back to `ease`, like CSS does. */
export function parseEasing(value?: string): Bezier {
  if (!value) return EASE;
  const named = NAMED[value];
  if (named) return named;
  const args = /^cubic-bezier\((.+)\)$/.exec(value.trim())?.[1];
  const [x1, y1, x2, y2, ...rest] = (args ?? "")
    .split(",")
    .map((n) => (n.trim() ? Number(n) : NaN));
  const valid =
    rest.length === 0 &&
    [x1, y1, x2, y2].every((n) => Number.isFinite(n)) &&
    x1! >= 0 &&
    x1! <= 1 &&
    x2! >= 0 &&
    x2! <= 1;
  return valid ? [x1!, y1!, x2!, y2!] : EASE;
}
