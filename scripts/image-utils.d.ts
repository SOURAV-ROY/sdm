/** Declaration file for scripts/image-utils.mjs */

export const MODERN_FORMATS: readonly ["avif", "webp"];

export const DEFAULT_QUALITY: Readonly<{ avif: number; webp: number }>;

export function isPngPath(src: string | undefined | null): boolean;

export function basePath(src: string | undefined | null): string;

export function modernVariantPath(src: string, format: string): string;

export function buildImageManifest(paths: string[]): {
  source: string;
  avif: string;
  webp: string;
}[];

export function shouldRegenerate(
  sourceMtimeMs: number,
  outputMtimeMs: number | undefined
): boolean;

export function renderPicture(
  imgHtml: string,
  src: string,
  hasVariant?: (src: string) => boolean
): string;

export function formatBytes(bytes: number): string;

export function savingsPercent(
  originalBytes: number | undefined,
  optimizedBytes: number
): number;
