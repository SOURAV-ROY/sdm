import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import "./custom.css";
import HomeContent from "./HomeContent.vue";
import { h } from "vue";

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      "home-features-after": () => h(HomeContent),
    });
  },
  enhanceApp({ router }) {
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
