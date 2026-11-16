import { describe, it, expect, beforeEach, vi } from "vitest";
import { ref, nextTick } from "vue";
import {
  cleanTextForWordCount,
  countWords,
  calculateReadingTime,
  extractDocText,
  useReadingTime,
  DEFAULT_WORDS_PER_MINUTE,
} from "../../.vitepress/theme/composables/useReadingTime";

describe("useReadingTime Composable (Task 3.1.4)", () => {
  describe("cleanTextForWordCount", () => {
    it("handles empty or null input safely", () => {
      expect(cleanTextForWordCount("")).toBe("");
      expect(cleanTextForWordCount(null as unknown as string)).toBe("");
    });

    it("strips YAML frontmatter", () => {
      const raw = `---
title: System Design
difficulty: advanced
---
# Main Architecture
Here is the text.`;
      const cleaned = cleanTextForWordCount(raw);
      expect(cleaned).not.toContain("title: System Design");
      expect(cleaned).toContain("Main Architecture");
      expect(cleaned).toContain("Here is the text.");
    });

    it("strips HTML tags but retains inner text", () => {
      const raw = `<div class="box"><p>Distributed systems are <strong>hard</strong>.</p></div>`;
      const cleaned = cleanTextForWordCount(raw);
      expect(cleaned).toBe("Distributed systems are hard.");
    });

    it("strips markdown images and converts links to plain text", () => {
      const raw = `Check out this diagram: ![Architecture](/diag.png). See [Kafka Docs](https://kafka.apache.org) for details.`;
      const cleaned = cleanTextForWordCount(raw);
      expect(cleaned).not.toContain("/diag.png");
      expect(cleaned).toContain("Kafka Docs");
      expect(cleaned).not.toContain("https://kafka.apache.org");
    });

    it("strips code fences while preserving code tokens", () => {
      const raw = "```typescript\nconst cluster = new RaftCluster();\n```";
      const cleaned = cleanTextForWordCount(raw);
      expect(cleaned).not.toContain("```");
      expect(cleaned).toContain("const cluster = new RaftCluster();");
    });
  });

  describe("countWords", () => {
    it("returns 0 for empty or whitespace-only input", () => {
      expect(countWords("")).toBe(0);
      expect(countWords("   \n\t  ")).toBe(0);
    });

    it("counts words correctly across standard prose", () => {
      const text =
        "Consistent hashing maps both servers and keys onto a circular ring.";
      expect(countWords(text)).toBe(11);
    });
  });

  describe("calculateReadingTime (words / 200wpm)", () => {
    it("calculates 0 minutes for 0 words", () => {
      const result = calculateReadingTime(0, 200);
      expect(result.words).toBe(0);
      expect(result.minutes).toBe(0);
      expect(result.text).toBe("0 min read");
    });

    it("calculates 1 minute for 1 to 200 words", () => {
      const res1 = calculateReadingTime(50, 200);
      expect(res1.minutes).toBe(1);
      expect(res1.text).toBe("1 min read");
      expect(res1.wordsText).toBe("50 words");

      const res200 = calculateReadingTime(200, 200);
      expect(res200.minutes).toBe(1);
      expect(res200.text).toBe("1 min read");
    });

    it("calculates 2 minutes for 201 to 400 words", () => {
      const res201 = calculateReadingTime(201, 200);
      expect(res201.minutes).toBe(2);
      expect(res201.text).toBe("2 min read");
    });

    it("calculates 4 minutes for 800 words", () => {
      const result = calculateReadingTime(800, 200);
      expect(result.minutes).toBe(4);
      expect(result.text).toBe("4 min read");
      expect(result.wordsText).toBe("800 words");
      expect(result.wpm).toBe(200);
    });

    it("accepts custom words-per-minute speed", () => {
      const result = calculateReadingTime(500, 100);
      expect(result.minutes).toBe(5);
      expect(result.wpm).toBe(100);
    });

    it("accepts a raw text string and computes words automatically", () => {
      const prose = new Array(600).fill("architecture").join(" ");
      const result = calculateReadingTime(prose, 200);
      expect(result.words).toBe(600);
      expect(result.minutes).toBe(3);
      expect(result.text).toBe("3 min read");
    });
  });

  describe("extractDocText", () => {
    it("extracts text from provided container", () => {
      const el = document.createElement("div");
      el.textContent = "Hello distributed systems world";
      expect(extractDocText(el)).toBe("Hello distributed systems world");
    });
  });

  describe("useReadingTime composable", () => {
    it("reactively computes reading time from sourceText ref", async () => {
      const textRef = ref("Word ".repeat(400));
      const { words, minutes, text } = useReadingTime({
        sourceText: textRef,
        wpm: 200,
      });

      expect(words.value).toBe(400);
      expect(minutes.value).toBe(2);
      expect(text.value).toBe("2 min read");

      // Update ref
      textRef.value = "Word ".repeat(800);
      await nextTick();
      expect(words.value).toBe(800);
      expect(minutes.value).toBe(4);
      expect(text.value).toBe("4 min read");
    });
  });
});
