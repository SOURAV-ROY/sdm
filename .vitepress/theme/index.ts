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
import { h } from "vue";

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
