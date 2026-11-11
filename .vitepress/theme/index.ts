import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import "./custom.css";
import HomeContent from "./HomeContent.vue";
import SystemDesignParticles from "./SystemDesignParticles.vue";
import Roadmap from "./Roadmap.vue";
import ConceptCard from "./components/ConceptCard.vue";
import EstimationCalculator from "./components/EstimationCalculator.vue";
import ProgressTracker from "./components/ProgressTracker.vue";
import TimelineStep from "./components/TimelineStep.vue";
import RelatedConcepts from "./components/RelatedConcepts.vue";
import DifficultyBadge from "./components/DifficultyBadge.vue";
import MermaidBlock from "./components/MermaidBlock.vue";
import MermaidToolbar from "./components/MermaidToolbar.vue";
import TradeOffTable from "./components/TradeOffTable.vue";
import MathFormula from "./components/MathFormula.vue";
import Quiz from "./components/Quiz.vue";
import CodePlayground from "./components/CodePlayground.vue";
import { buildMermaidConfig } from "./composables/useMermaidEnhance";
import { h } from "vue";

/**
 * Brand-aligned Mermaid config (Tasks 1.2.1 + 1.2.3 + 1.2.5).
 * Built once at module load and applied lazily the first time
 * `mermaid.render()` is invoked. See `enhanceApp()` for the actual
 * `mermaid.initialize()` call — kept lazy to preserve per-route
 * bundle splitting.
 */
export const MERMAID_CONFIG = buildMermaidConfig({
  enableClickCallbacks: true,
});

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      "layout-bottom": () => h(SystemDesignParticles),
      "home-features-after": () => h(HomeContent),
    });
  },
  enhanceApp({ app, router }) {
    app.component("Roadmap", Roadmap);
    // Register interactive components globally so authors can drop them
    // straight into markdown without imports.
    app.component("ConceptCard", ConceptCard);
    app.component("EstimationCalculator", EstimationCalculator);
    app.component("ProgressTracker", ProgressTracker);
    app.component("TimelineStep", TimelineStep);
    app.component("RelatedConcepts", RelatedConcepts);
    app.component("DifficultyBadge", DifficultyBadge);
    app.component("MermaidBlock", MermaidBlock);
    app.component("MermaidToolbar", MermaidToolbar);
    app.component("TradeOffTable", TradeOffTable);
    app.component("MathFormula", MathFormula);
    app.component("Quiz", Quiz);
    app.component("CodePlayground", CodePlayground);

    // ── Mermaid enhancements (Tasks 1.2.1, 1.2.3, 1.2.5) ─────────────
    // Apply the brand palette as soon as mermaid is available. We do
    // this dynamically because mermaid is code-split into its own
    // chunk by vitepress-plugin-mermaid — importing it at the top
    // level would force it into every page's initial bundle.
    if (typeof window !== "undefined") {
      void import("mermaid").then(({ default: mermaid }) => {
        try {
          mermaid.initialize(MERMAID_CONFIG);
          // Expose for debugging / advanced authors.
          (window as unknown as { __sdmMermaid?: unknown }).__sdmMermaid =
            mermaid;
        } catch (err) {
          // eslint-disable-next-line no-console
          console.warn("[mermaid] initialize() failed:", err);
        }
      });
    }

    if (typeof window !== "undefined" && router) {
      router.onAfterRouteChange = () => {
        window.scrollTo(0, 0);
        document.body.style.overflow = "";
        document.body.style.overflowX = "";
        document.documentElement.style.overflow = "";
        document.documentElement.style.overflowX = "";
      };
    }
  },
} satisfies Theme;
