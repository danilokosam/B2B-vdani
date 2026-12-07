import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Reads the colour tokens of one theme block (":root" or ".dark") from globals.css. */
function tokens(selector: ":root" | ".dark"): Record<string, [number, number, number]> {
  const css = readFileSync(new URL("../globals.css", import.meta.url), "utf8");
  const block = css.match(new RegExp(`^${selector.replace(".", "\\.")} \\{([^}]*)\\}`, "m"))?.[1];
  if (!block) throw new Error(`no ${selector} block`);
  const result: Record<string, [number, number, number]> = {};
  for (const [, name, l, c, h] of block.matchAll(/--([\w-]+):\s*oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)) {
    result[name!] = [Number(l), Number(c), Number(h)];
  }
  return result;
}

/** WCAG relative luminance of an OKLCH colour (via linear sRGB, clipped to the gamut). */
function luminance([l, c, h]: [number, number, number]): number {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (x: number) => Math.min(1, Math.max(0, x));
  const r = clip(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S);
  const g = clip(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S);
  const bl = clip(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

const contrast = (x: [number, number, number], y: [number, number, number]) => {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** Text colour → backgrounds it is used on. */
const TEXT_ON: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["foreground", ["background", "card", "muted"]],
  ["muted-foreground", ["background", "card", "muted"]],
  ["primary", ["background", "card"]],
  ["primary-foreground", ["primary"]],
  ["secondary-foreground", ["secondary"]],
  ["accent-foreground", ["accent"]],
  ["destructive", ["background", "card"]],
  ["success", ["background", "card"]],
  ["warning", ["background", "card"]],
  ["info", ["background", "card"]],
  ["brand-foreground", ["brand"]],
  ["brand-accent", ["brand"]],
  ["brand", ["brand-accent"]],
  ["popover-foreground", ["popover"]],
];

describe.each([":root", ".dark"] as const)("palette %s", (selector) => {
  const palette = tokens(selector);

  it.each(TEXT_ON)("%s text keeps at least 4.5:1 contrast (WCAG AA)", (text, backgrounds) => {
    for (const background of backgrounds) {
      const ratio = contrast(palette[text]!, palette[background]!);
      expect(ratio, `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
