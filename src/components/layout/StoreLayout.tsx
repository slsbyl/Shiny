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
        <Suspense fallback={<PageLoader />}>
          {/* No fade-out: while a page faded out it already showed the next page, so two copies existed
              for a moment and anything typed into the leaving one was lost (DEF-007). */}
          <PageTransition key={location.pathname}>
            <Outlet />
          </PageTransition>
        </Suspense>
      </main>
      {withShippingBand && <ShippingBand />}
      <Footer />
    </div>
  );
};

export default StoreLayout;
