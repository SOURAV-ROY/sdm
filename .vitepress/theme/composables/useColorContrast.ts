/**
 * useColorContrast — Task 3.3.3: WCAG AA colour contrast utilities.
 *
 * Pure, dependency-free helpers for parsing hex/rgb(a) colours, compositing
 * translucent layers over a surface, computing the WCAG relative luminance /
 * contrast ratio and asserting the AA thresholds (4.5:1 body text, 3:1 large
 * text and non-text UI affordances). Used by the component test suite to
 * audit every hand-picked colour pair shipped by the newer components.
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export type ContrastKind = "text" | "largeText" | "ui";

export interface ColorPair {
  /** Human-readable component/element name used in failure messages. */
  name: string;
  /** Foreground (text or UI) colour. */
  foreground: string;
  /** Surface the foreground is painted on. */
  background: string;
  /** Which WCAG AA threshold applies. */
  kind?: ContrastKind;
}

export interface ContrastIssue {
  name: string;
  ratio: number;
  required: number;
  description: string;
}

/** WCAG 2.1 AA minimum contrast ratios. */
export const AA_THRESHOLDS: Readonly<Record<ContrastKind, number>> =
  Object.freeze({ text: 4.5, largeText: 3, ui: 3 });

const HEX_RE = /^#([0-9a-f]{3,8})$/i;
const RGB_RE =
  /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)$/i;

/** Parse `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()`. */
export function parseColor(value: string): Rgba | null {
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  if (text === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (text === "white" || text === "#fff" || text === "#ffffff")
    return { r: 255, g: 255, b: 255, a: 1 };
  if (text === "black" || text === "#000" || text === "#000000")
    return { r: 0, g: 0, b: 0, a: 1 };

  const hex = HEX_RE.exec(text);
  if (hex) {
    const digits = hex[1];
    if (digits.length === 3 || digits.length === 4) {
      const expand = (c: string) => parseInt(c + c, 16);
      return {
        r: expand(digits[0]),
        g: expand(digits[1]),
        b: expand(digits[2]),
        a: digits.length === 4 ? parseInt(digits[3] + digits[3], 16) / 255 : 1,
      };
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: parseInt(digits.slice(0, 2), 16),
        g: parseInt(digits.slice(2, 4), 16),
        b: parseInt(digits.slice(4, 6), 16),
        a: digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1,
      };
    }
    return null;
  }

  const rgb = RGB_RE.exec(text);
  if (rgb) {
    const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]);
    return {
      r: Number(rgb[1]),
      g: Number(rgb[2]),
      b: Number(rgb[3]),
      a: Math.min(1, Math.max(0, alpha)),
    };
  }
  return null;
}

/** Blend a possibly translucent foreground over an opaque surface. */
export function compositeColor(foreground: Rgba, background: Rgb): Rgb {
  const a = foreground.a;
  return {
    r: Math.round(foreground.r * a + background.r * (1 - a)),
    g: Math.round(foreground.g * a + background.g * (1 - a)),
    b: Math.round(foreground.b * a + background.b * (1 - a)),
  };
}

/** WCAG 2.1 relative luminance (0 = black, 1 = white). */
export function relativeLuminance(color: Rgb): number {
  const channel = (value: number) => {
    const c = Math.min(1, Math.max(0, value / 255));
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * channel(color.r) +
    0.7152 * channel(color.g) +
    0.0722 * channel(color.b)
  );
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrastRatio(foreground: string, background: string): number {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (!fg || !bg) return 0;

  const opaqueBg = compositeColor(bg, { r: 255, g: 255, b: 255 });
  const opaqueFg = compositeColor(fg, opaqueBg);
  const l1 = relativeLuminance(opaqueFg);
  const l2 = relativeLuminance(opaqueBg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** True when a ratio satisfies the requested AA threshold. */
export function meetsAA(ratio: number, kind: ContrastKind = "text"): boolean {
  return ratio + 1e-9 >= AA_THRESHOLDS[kind];
}

/** Colours that must never be used as plain text/foreground again. */
export const FORBIDDEN_TEXT_COLORS: readonly string[] = Object.freeze([
  "#10b981",
  "#34d399",
  "#059669",
  "#f59e0b",
  "#d97706",
  "#fbbf24",
  "#ef4444",
  "#dc2626",
  "#b91c1c",
  "#3b82f6",
  "#2563eb",
  "#1e40af",
  "#0284c7",
  "#0369a1",
  "#8b5cf6",
  "#7c3aed",
  "#6d28d9",
  "#e11d48",
  "#6a6a71",
  "#929295",
]);

/**
 * Find `color: #hex` declarations (not `border-color` / `background-color`)
 * using a colour that fails AA on at least one of our surfaces. Components
 * should use the `--sdm-text-*` tokens instead.
 */
export function findForbiddenTextColors(source: string): string[] {
  const text = String(source ?? "");
  const found: string[] = [];
  const re = /(?:^|[;{\s])color\s*:\s*(#[0-9a-f]{3,8})\b/gim;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const value = match[1].toLowerCase();
    if (FORBIDDEN_TEXT_COLORS.includes(value)) found.push(value);
  }
  return found;
}

/** Audit a list of real colour pairs; returns only the failures. */
export function auditColorPairs(pairs: readonly ColorPair[]): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  for (const pair of pairs) {
    const kind = pair.kind ?? "text";
    const required = AA_THRESHOLDS[kind];
    const ratio = contrastRatio(pair.foreground, pair.background);
    if (!meetsAA(ratio, kind)) {
      issues.push({
        name: pair.name,
        ratio: Math.round(ratio * 100) / 100,
        required,
        description: `${pair.name}: ${pair.foreground} on ${pair.background} is ${(
          Math.round(ratio * 100) / 100
        ).toFixed(2)}:1 (needs ${required}:1 for ${kind})`,
      });
    }
  }
  return issues;
}
