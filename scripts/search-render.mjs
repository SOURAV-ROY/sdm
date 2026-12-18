/**
 * search-render.mjs — Build-time HTML cleaner for VitePress local search.
 *
 * VitePress's `localSearchPlugin` indexes `md.render()` output by stripping
 * `<...>` tags without removing hidden accessibility text, rendered MathJax
 * SVG containers, or HTML entities. That caused `@localSearchIndexroot` to
 * index screen-reader Mermaid descriptions (`"Diagram type: flowchart..."`)
 * and entity artifacts (`amp`, `quot`), pushing the chunk past 2000 kB.
 *
 * Wired into `themeConfig.search.options._render` in `.vitepress/config.ts`.
 */

/**
 * Remove non-prose / duplicate markup and decode HTML entities before
 * VitePress splits the rendered page into MiniSearch sections.
 */
export function stripSearchNoise(html) {
  return (
    String(html ?? "")
      .replace(
        /<p\b[^>]*class="[^"]*\bsdm-sr-only\b[^"]*"[^>]*>[\s\S]*?<\/p>/gi,
        ""
      )
      .replace(/<mjx-container\b[^>]*>[\s\S]*?<\/mjx-container>/gi, " ")
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
      // Fenced code blocks and Mermaid sources are implementation detail, not
      // prose — indexing them bloats @localSearchIndexroot past the 2000 kB
      // chunk budget and hurts result relevance. Code content is HTML-escaped,
      // so no inner markup can contain a literal </div> or </pre>.
      .replace(
        /<div\b[^>]*class="[^"]*\blanguage-[^"]*"[^>]*>[\s\S]*?<\/div>/gi,
        " "
      )
      .replace(
        /<div\b[^>]*class="[^"]*\bmermaid\b[^"]*"[^>]*>[\s\S]*?<\/div>/gi,
        " "
      )
      .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, " ")
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&(?:amp|quot|lt|gt|nbsp);|&#\d+;|&#x[0-9a-f]+;/gi, " ")
  );
}

/**
 * VitePress `search.options._render` hook. Mirrors VitePress's default
 * `search: false` frontmatter skip and strips index-bloating markup noise.
 */
export function renderSearchableHtml(src, env, md) {
  const html = md.render(src, env);
  if (env?.frontmatter?.search === false) return "";
  return stripSearchNoise(html);
}
