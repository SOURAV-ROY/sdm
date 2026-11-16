import {
  ref,
  computed,
  onMounted,
  watch,
  nextTick,
  getCurrentInstance,
  isRef,
} from "vue";
import type { Ref } from "vue";
import { useRoute } from "vitepress";

export const DEFAULT_WORDS_PER_MINUTE = 200;

export interface ReadingTimeResult {
  /** Total word count */
  words: number;
  /** Estimated reading duration in minutes (Math.ceil(words / wpm)) */
  minutes: number;
  /** Human-readable reading time string, e.g. "5 min read" */
  text: string;
  /** Human-readable word count string, e.g. "1,020 words" */
  wordsText: string;
  /** Words per minute used for calculation */
  wpm: number;
}

/**
 * Strips frontmatter, HTML tags, and markdown markup to extract raw prose words.
 */
export function cleanTextForWordCount(raw: string): string {
  if (!raw) return "";

  let cleaned = raw;

  // 1. Strip YAML frontmatter (between --- delimiters at start)
  cleaned = cleaned.replace(/^---[\s\S]*?---\s*/, "");

  // 2. Strip HTML/XML/Vue tags
  cleaned = cleaned.replace(/<[^>]+>/g, " ");

  // 3. Strip markdown image tags ![alt](url)
  cleaned = cleaned.replace(/!\[([^\]]*)\]\([^)]*\)/g, "");

  // 4. Convert markdown links [text](url) to just text
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

  // 5. Strip code block ticks (keep code content itself)
  cleaned = cleaned.replace(/```[a-zA-Z0-9_-]*/g, " ");
  cleaned = cleaned.replace(/```/g, " ");
  cleaned = cleaned.replace(/`([^`]+)`/g, "$1");

  // 6. Strip markdown headings, blockquotes, bullets, horizontal rules
  cleaned = cleaned.replace(/^[#>\-*_~+=|]+/gm, " ");

  // 7. Clean whitespace before punctuation
  cleaned = cleaned.replace(/\s+([.,;:!?])/g, "$1");

  // 8. Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  return cleaned;
}

/**
 * Counts words in a string using whitespace boundaries.
 */
export function countWords(text: string): number {
  if (!text) return 0;
  const cleaned = cleanTextForWordCount(text);
  if (!cleaned) return 0;
  const words = cleaned.split(/\s+/).filter((w) => w.length > 0);
  return words.length;
}

/**
 * Calculates estimated reading time using the formula: words / 200wpm.
 */
export function calculateReadingTime(
  contentOrWords: string | number,
  wpm: number = DEFAULT_WORDS_PER_MINUTE
): ReadingTimeResult {
  const safeWpm = Math.max(1, wpm || DEFAULT_WORDS_PER_MINUTE);
  const words =
    typeof contentOrWords === "number"
      ? Math.max(0, Math.round(contentOrWords))
      : countWords(contentOrWords);

  // Standard formula: words / 200wpm (minimum 1 minute if document has words)
  const minutes = words > 0 ? Math.max(1, Math.ceil(words / safeWpm)) : 0;
  const text =
    minutes === 0
      ? "0 min read"
      : minutes === 1
        ? "1 min read"
        : `${minutes} min read`;
  const wordsText = `${words.toLocaleString()} words`;

  return {
    words,
    minutes,
    text,
    wordsText,
    wpm: safeWpm,
  };
}

/**
 * Extracts visible article text from the document DOM.
 */
export function extractDocText(container?: Element | null): string {
  if (container) {
    return container.textContent || "";
  }
  if (typeof document === "undefined") {
    return "";
  }

  // Look for VitePress content element
  const docEl =
    document.querySelector(".vp-doc") ||
    document.querySelector(".VPDoc .content") ||
    document.querySelector("main.main") ||
    document.querySelector("article");

  return docEl ? docEl.textContent || "" : "";
}

export interface UseReadingTimeOptions {
  /** Words per minute (defaults to 200) */
  wpm?: number;
  /** Explicit content or text to measure instead of DOM lookup */
  sourceText?: string | Ref<string>;
}

/**
 * useReadingTime composable:
 * Measures word count and reading time for the current page.
 */
export function useReadingTime(options: UseReadingTimeOptions = {}) {
  const wpm = options.wpm ?? DEFAULT_WORDS_PER_MINUTE;
  const words = ref<number>(0);
  const minutes = ref<number>(0);
  const text = ref<string>("0 min read");
  const wordsText = ref<string>("0 words");
  const isCalculated = ref<boolean>(false);

  let route: { path: string } | undefined;
  try {
    route = useRoute();
  } catch {
    route = undefined;
  }

  function compute(rawText?: string) {
    let content = rawText;
    if (content === undefined) {
      if (options.sourceText !== undefined) {
        content = isRef(options.sourceText)
          ? options.sourceText.value
          : options.sourceText;
      } else {
        content = extractDocText();
      }
    }

    const result = calculateReadingTime(content, wpm);
    words.value = result.words;
    minutes.value = result.minutes;
    text.value = result.text;
    wordsText.value = result.wordsText;
    isCalculated.value = true;
  }

  // Initial computation if explicit sourceText is available
  if (options.sourceText !== undefined) {
    compute();
    if (isRef(options.sourceText)) {
      watch(options.sourceText, (newVal) => compute(newVal));
    }
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      // Wait for DOM to finish rendering content
      void nextTick(() => {
        compute();
        // Second tick in case of hydration delay
        if (typeof window !== "undefined") {
          setTimeout(() => compute(), 100);
        }
      });
    });
  }

  if (route) {
    watch(
      () => route?.path,
      () => {
        isCalculated.value = false;
        void nextTick(() => {
          compute();
          if (typeof window !== "undefined") {
            setTimeout(() => compute(), 100);
          }
        });
      }
    );
  }

  return {
    words,
    minutes,
    text,
    wordsText,
    wpm,
    isCalculated,
    recalculate: compute,
  };
}
