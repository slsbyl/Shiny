import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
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
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition key={location.pathname}>
              <Outlet />
            </PageTransition>
          </AnimatePresence>
        </Suspense>
      </main>
      {withShippingBand && <ShippingBand />}
      <Footer />
    </div>
  );
};

export default StoreLayout;
