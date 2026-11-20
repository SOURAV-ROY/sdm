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
import ReadingProgressBar from "./components/ReadingProgressBar.vue";
import ReadingTime from "./components/ReadingTime.vue";
import PageCompletion from "./components/PageCompletion.vue";
import Flashcards from "./components/Flashcards.vue";
import DifficultyFilter from "./components/DifficultyFilter.vue";
import SearchSynonyms from "./components/SearchSynonyms.vue";
import CodeCopyButton from "./components/CodeCopyButton.vue";
import SuggestEdit from "./components/SuggestEdit.vue";
import ShortcutsHelp from "./components/ShortcutsHelp.vue";
import XPBadge from "./components/XPBadge.vue";
import StreakBadge from "./components/StreakBadge.vue";
import AchievementBadge from "./components/AchievementBadge.vue";
import ProfilePage from "./components/ProfilePage.vue";
import ContributionHeatmap from "./components/ContributionHeatmap.vue";
import LeaderboardPanel from "./components/LeaderboardPanel.vue";
import ConsistentHashRing from "./components/viz/ConsistentHashRing.vue";
import LoadBalancer from "./components/viz/LoadBalancer.vue";
import RateLimiter from "./components/viz/RateLimiter.vue";
import CacheSim from "./components/viz/CacheSim.vue";
import Replication from "./components/viz/Replication.vue";
import MQ from "./components/viz/MQ.vue";
import CAP from "./components/viz/CAP.vue";
import Raft from "./components/viz/Raft.vue";
import CDN from "./components/viz/CDN.vue";
import Sharding from "./components/viz/Sharding.vue";
import BloomFilter from "./components/viz/BloomFilter.vue";
import {
  initHeadingFadeIn,
  initSidebarStagger,
  initParallaxHero,
  initSmoothTOCScroll,
} from "./composables/useScrollAnimation";
import { initCardTilt } from "./composables/useCardTilt";
import { initDarkModeTransition } from "./composables/useDarkModeTransition";
import { initHeroGradient } from "./composables/useHeroGradient";
import { buildMermaidConfig } from "./composables/useMermaidEnhance";
import { labelRenderedDiagrams } from "./composables/useDiagramA11y";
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
      "layout-top": () => h(ReadingProgressBar),
      "layout-bottom": () => [
        h(SystemDesignParticles),
        h(ShortcutsHelp),
        h(XPBadge),
        h(StreakBadge),
        h(AchievementBadge),
      ],
      "sidebar-nav-before": () => [h(DifficultyFilter), h(SearchSynonyms)],
      "home-features-after": () => h(HomeContent),
      "doc-before": () => h(ReadingTime),
      "doc-footer-before": () => [h(PageCompletion), h(SuggestEdit)],
    });
  },
  enhanceApp({ app, router }) {
    app.component("Roadmap", Roadmap);
    // Register interactive components globally so authors can drop them
    // straight into Markdown without imports.
    app.component("ConceptCard", ConceptCard);
    app.component("EstimationCalculator", EstimationCalculator);
    app.component("ProgressTracker", ProgressTracker);
    app.component("PageCompletion", PageCompletion);
    app.component("MarkComplete", PageCompletion);
    app.component("ReadingTime", ReadingTime);
    app.component("DifficultyFilter", DifficultyFilter);
    app.component("SearchSynonyms", SearchSynonyms);
    app.component("CodeCopyButton", CodeCopyButton);
    app.component("SuggestEdit", SuggestEdit);
    app.component("ShortcutsHelp", ShortcutsHelp);
    app.component("XPBadge", XPBadge);
    app.component("StreakBadge", StreakBadge);
    app.component("AchievementBadge", AchievementBadge);
    app.component("ProfilePage", ProfilePage);
    app.component("ContributionHeatmap", ContributionHeatmap);
    app.component("LeaderboardPanel", LeaderboardPanel);
    app.component("Flashcards", Flashcards);
    app.component("FlashcardReview", Flashcards);
    app.component("TimelineStep", TimelineStep);
    app.component("RelatedConcepts", RelatedConcepts);
    app.component("DifficultyBadge", DifficultyBadge);
    app.component("MermaidBlock", MermaidBlock);
    app.component("MermaidToolbar", MermaidToolbar);
    app.component("TradeOffTable", TradeOffTable);
    app.component("MathFormula", MathFormula);
    app.component("Quiz", Quiz);
    app.component("CodePlayground", CodePlayground);
    app.component("ReadingProgressBar", ReadingProgressBar);
    app.component("ConsistentHashRing", ConsistentHashRing);
    app.component("LoadBalancer", LoadBalancer);
    app.component("RateLimiter", RateLimiter);
    app.component("CacheSim", CacheSim);
    app.component("Replication", Replication);
    app.component("MQ", MQ);
    app.component("CAP", CAP);
    app.component("Raft", Raft);
    app.component("CDN", CDN);
    app.component("Sharding", Sharding);
    app.component("BloomFilter", BloomFilter);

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

      // ── Scroll & Animation enhancements (Tasks 2.1.1 - 2.1.8) ───────
      initSmoothTOCScroll();
      initParallaxHero();
      initDarkModeTransition();

      // Task 3.3.4 — Mermaid renders its SVG asynchronously, so keep
      // annotating labelled containers as they appear (and on route change).
      let diagramObserver: MutationObserver | null = null;
      const initDiagramA11y = () => {
        labelRenderedDiagrams(document);
        if (typeof MutationObserver !== "undefined" && !diagramObserver) {
          diagramObserver = new MutationObserver(() => {
            labelRenderedDiagrams(document);
          });
          diagramObserver.observe(document.body, {
            childList: true,
            subtree: true,
          });
        }
      };

      const initPagePolish = () => {
        initHeadingFadeIn();
        initSidebarStagger();
        initHeroGradient();
        initCardTilt();
        initDiagramA11y();
      };

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initPagePolish);
      } else {
        setTimeout(initPagePolish, 60);
      }
    }

    if (typeof window !== "undefined" && router) {
      router.onAfterRouteChange = () => {
        window.scrollTo(0, 0);
        document.body.style.overflow = "";
        document.body.style.overflowX = "";
        document.documentElement.style.overflow = "";
        document.documentElement.style.overflowX = "";

        setTimeout(() => {
          initHeadingFadeIn();
          initSidebarStagger();
          initParallaxHero();
          initHeroGradient();
          initCardTilt();
          initDiagramA11y();
        }, 60);
      };
    }
  },
} satisfies Theme;
