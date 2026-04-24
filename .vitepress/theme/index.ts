import DefaultTheme from "vitepress/theme";
import "./custom.css";

export default {
  ...DefaultTheme,
  enhanceApp({ router }: any) {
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
};
