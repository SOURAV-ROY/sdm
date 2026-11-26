import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import "./custom.css";
import HomeContent from "./HomeContent.vue";
import HeroArchitecture from "./HeroArchitecture.vue";
import SystemDesignParticles from "./SystemDesignParticles.vue";
import OfflineReady from "./components/OfflineReady.vue";
import ConceptCard from "./components/ConceptCard.vue";
import ProgressTracker from "./components/ProgressTracker.vue";
import TimelineStep from "./components/TimelineStep.vue";
import RelatedConcepts from "./components/RelatedConcepts.vue";
import DifficultyBadge from "./components/DifficultyBadge.vue";
import MermaidBlock from "./components/MermaidBlock.vue";
import MermaidToolbar from "./components/MermaidToolbar.vue";
import TradeOffTable from "./components/TradeOffTable.vue";
import MathFormula from "./components/MathFormula.vue";
import Quiz from "./components/Quiz.vue";
import ReadingProgressBar from "./components/ReadingProgressBar.vue";
import ReadingTime from "./components/ReadingTime.vue";
import PageCompletion from "./components/PageCompletion.vue";
import DifficultyFilter from "./components/DifficultyFilter.vue";
import SearchSynonyms from "./components/SearchSynonyms.vue";
import CodeCopyButton from "./components/CodeCopyButton.vue";
import SuggestEdit from "./components/SuggestEdit.vue";
import ShortcutsHelp from "./components/ShortcutsHelp.vue";
import XPBadge from "./components/XPBadge.vue";
import StreakBadge from "./components/StreakBadge.vue";
import AchievementBadge from "./components/AchievementBadge.vue";
import { createLazyComponent } from "./composables/useLazyOnVisible";
import {
  initHeadingFadeIn,
  initSidebarStagger,
  initParallaxHero,
  initSmoothTOCScroll,
} from "./composables/useScrollAnimation";
import { initCardTilt } from "./composables/useCardTilt";
import { initDarkModeTransition } from "./composables/useDarkModeTransition";
import { initHeroGradient } from "./composables/useHeroGradient";
import { labelRenderedDiagrams } from "./composables/useDiagramA11y";
import { initHoverPrefetch } from "./composables/useHoverPrefetch";
import {
  armMermaidLoader,
  createLazyMermaid,
} from "./composables/useMermaidLazy";
import { defineAsyncComponent, h, type Component } from "vue";

// Code-split heavy route-specific and interactive components so pages that
// do not use them (such as `/`) do not download `ts-fsrs`, `Roadmap`, or
// `ProfilePage` inside the shared `theme` chunk.
const Roadmap = defineAsyncComponent(() => import("./Roadmap.vue"));
const EstimationCalculator = defineAsyncComponent(
  () => import("./components/EstimationCalculator.vue")
);
const Flashcards = defineAsyncComponent(
  () => import("./components/Flashcards.vue")
);
const CodePlayground = defineAsyncComponent(
  () => import("./components/CodePlayground.vue")
);
const ProfilePage = defineAsyncComponent(
  () => import("./components/ProfilePage.vue")
);
const ContributionHeatmap = defineAsyncComponent(
  () => import("./components/ContributionHeatmap.vue")
);
const LeaderboardPanel = defineAsyncComponent(
  () => import("./components/LeaderboardPanel.vue")
);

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
      "home-hero-image": () => h(HeroArchitecture),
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
    // Task 4.1.7 — replace the plugin's eager renderer with a synchronous
    // placeholder. The real Mermaid.vue chunk is imported only when the first
    // .mermaid block approaches the viewport (see armMermaidLoader below).
    app.component("Mermaid", createLazyMermaid());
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

    // Task 4.1.7 — one observer on the FIRST diagram drives the single
    // dynamic import of Mermaid.vue (and therefore the mermaid engine chunk).
    // Re-arm on every route change; the import itself is cached module-wide.
    let disposeMermaidLoader = () => {};
    const initMermaidOnIntersection = () => {
      disposeMermaidLoader();
      disposeMermaidLoader = armMermaidLoader(document);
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
      // Task 4.1.8 — hover/focus prefetch for next/prev pager links.
      initHoverPrefetch();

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
