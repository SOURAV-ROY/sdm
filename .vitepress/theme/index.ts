import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import "./custom.css";
import HomeContent from "./HomeContent.vue";
import SystemDesignParticles from "./SystemDesignParticles.vue";
import Roadmap from "./Roadmap.vue";
import OfflineReady from "./components/OfflineReady.vue";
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
import {
  createLazyComponent,
  observeOnce,
} from "./composables/useLazyOnVisible";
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
import { h, type Component } from "vue";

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
        h(OfflineReady),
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
    // Task 4.1.4 — the 11 simulators are heavy; register viewport-gated
    // wrappers so their dynamic import() only fires when one is scrolled near.
    const lazyViz = (
      name: string,
      loader: () => Promise<Component | { default: Component }>
    ) => app.component(name, createLazyComponent(loader, { name }));
    lazyViz(
      "ConsistentHashRing",
      () => import("./components/viz/ConsistentHashRing.vue")
    );
    lazyViz("LoadBalancer", () => import("./components/viz/LoadBalancer.vue"));
    lazyViz("RateLimiter", () => import("./components/viz/RateLimiter.vue"));
    lazyViz("CacheSim", () => import("./components/viz/CacheSim.vue"));
    lazyViz("Replication", () => import("./components/viz/Replication.vue"));
    lazyViz("MQ", () => import("./components/viz/MQ.vue"));
    lazyViz("CAP", () => import("./components/viz/CAP.vue"));
    lazyViz("Raft", () => import("./components/viz/Raft.vue"));
    lazyViz("CDN", () => import("./components/viz/CDN.vue"));
    lazyViz("Sharding", () => import("./components/viz/Sharding.vue"));
    lazyViz("BloomFilter", () => import("./components/viz/BloomFilter.vue"));

    // Task 4.1.4 — the Mermaid engine is imported only when a diagram is
    // near the viewport. The plugin registers the <Mermaid> renderer itself;
    // this only gates the heavy initialize() side of the equation.
    const initMermaidOnIntersection = () => {
      const first = document.querySelector(".mermaid");
      if (!first) return;
      observeOnce(
        first,
        () => {
          void import("mermaid").then(({ default: mermaid }) => {
            try {
              mermaid.initialize(MERMAID_CONFIG);
              (window as unknown as { __sdmMermaid?: unknown }).__sdmMermaid =
                mermaid;
            } catch (err) {
              // eslint-disable-next-line no-console
              console.warn("[mermaid] initialize() failed:", err);
            }
          });
        },
        "300px"
      );
    };

    // Task 3.3.4 — declared in enhanceApp scope so both the initial polish
    // and the route-change callback can use it.
    let diagramObserver: MutationObserver | null = null;
    const initDiagramA11y = () => {
      if (typeof document === "undefined") return;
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

    if (typeof window !== "undefined") {
      // ── Scroll & Animation enhancements (Tasks 2.1.1 - 2.1.8) ───────
      initSmoothTOCScroll();
      initParallaxHero();
      initDarkModeTransition();

      const initPagePolish = () => {
        initHeadingFadeIn();
        initSidebarStagger();
        initHeroGradient();
        initCardTilt();
        initDiagramA11y();
        initMermaidOnIntersection();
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
          initMermaidOnIntersection();
        }, 60);
      };
    }
  },
} satisfies Theme;
