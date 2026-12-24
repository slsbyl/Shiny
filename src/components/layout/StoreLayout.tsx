import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ShippingBand from "@/components/layout/ShippingBand";
import PageTransition from "@/components/motion/PageTransition";
import PageLoader from "@/components/layout/PageLoader";

/** Header + page + (optional) shipping band + footer. */
const StoreLayout = ({ withShippingBand = true }: { withShippingBand?: boolean }) => {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <a
        href="#main"
        className="sr-only z-[100] rounded bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {/* No fade-out: while a page faded out it already showed the next page, so two copies existed
            for a moment and anything typed into the leaving one was lost (DEF-007).
            The fade-in sits outside Suspense: a page that waits for its code after something was already
            shown (a staff page shows a loader while the session is checked) made React hide and re-show the
            fading wrapper, and the fade stopped at opacity 0, so the whole page stayed invisible (DEF-019). */}
        <PageTransition key={location.pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </PageTransition>
      </main>
      {withShippingBand && <ShippingBand />}
      <Footer />
    </div>
  );
};

export default StoreLayout;
