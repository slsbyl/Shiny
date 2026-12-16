import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { pixel } from "@/lib/metaPixel";

/** Start each new page at the top (keeps position for in-page query changes like filters), and count the page view for ads. */
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    pixel.pageView();
  }, [pathname]);
  return null;
};

export default ScrollToTop;
