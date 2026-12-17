import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import leopard from "@/assets/brand/shiny-leopard-cutout.webp";
import leopardSmall from "@/assets/brand/shiny-leopard-cutout-600.webp";
import HeartDoodle from "@/components/brand/HeartDoodle";
import SectionTitle from "@/components/brand/SectionTitle";
import ProductGrid, { ProductGridSkeleton } from "@/components/shop/ProductGrid";
import StatusMessage from "@/components/shop/StatusMessage";
import { useProducts } from "@/hooks/useCatalog";
import { holdSplash, releaseSplash, useSplashDone } from "@/lib/splash";
import type { Product } from "@/types";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Up to six pieces: new arrivals first (newest first), topped up with the rest of the catalogue. */
const pickNewArrivals = (products: Product[]) => {
  const fresh = products.filter((p) => p.isNewArrival);
  const rest = products.filter((p) => !p.isNewArrival);
  return [...fresh, ...rest].slice(0, 6);
};

const Sparkle = ({ className, delay }: { className: string; delay: number }) => (
  <motion.svg
    viewBox="0 0 20 20"
    aria-hidden
    className={`absolute h-3 w-3 fill-[#f3c3cb] ${className}`}
    initial={{ opacity: 0, scale: 0.4 }}
    animate={{ opacity: [0, 0.9, 0], scale: [0.4, 1, 0.4], rotate: [0, 45, 90] }}
    transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 2.2, delay, ease: "easeInOut" }}
  >
    <path d="M10 0c.7 5.2 4.8 9.3 10 10-5.2.7-9.3 4.8-10 10-.7-5.2-4.8-9.3-10-10C5.2 9.3 9.3 5.2 10 0Z" />
  </motion.svg>
);

/** Keeps the opening screen up until `ready` turns true (or the page goes away). */
const useSplashHold = (key: string, ready: boolean) => {
  useState(() => holdSplash(key));
  useEffect(() => {
    if (ready) releaseSplash(key);
  }, [key, ready]);
  useEffect(() => () => releaseSplash(key), [key]);
};

const Hero = () => {
  const ref = useRef<HTMLElement>(null);
  const leopardRef = useRef<HTMLImageElement>(null);
  const [leopardLoaded, setLeopardLoaded] = useState(false);
  useSplashHold("home-leopard", leopardLoaded);
  useEffect(() => {
    if (leopardRef.current?.complete) setLeopardLoaded(true);
  }, []);
  // The entrance plays once the opening screen fades, so it is never spent behind it.
  const play = useSplashDone();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const leopardY = useTransform(scrollYProgress, [0, 1], [0, 70]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -40]);

  return (
    <section ref={ref} className="leopard-paper relative overflow-hidden" aria-label="Shiny">
      {/* Phones: copy on top, leopard below. From tablets up: the desktop mockup composition, sized by screen width. */}
      <div className="relative mx-auto flex max-w-[1480px] flex-col items-center pt-10 md:block md:h-[min(49vw,45.3rem)] md:pt-0">
        {/* Copy */}
        <motion.div style={{ y: textY }} className="relative z-10 flex flex-col items-center px-5 text-center md:absolute md:inset-y-0 md:left-[7%] md:items-start md:justify-center md:px-0 md:pt-[min(4.4vw,4rem)] md:text-left">
          <h1 className="font-display text-[2.6rem] leading-[0.98] md:text-[min(6vw,5.6rem)] tracking-[-0.02em] text-ink">
            {["modesty,", "made beautiful"].map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.08em]">
                <motion.span
                  className="block"
                  initial={{ y: "105%", opacity: 0 }}
                  animate={play ? { y: 0, opacity: 1 } : undefined}
                  transition={{ duration: 1.1, delay: 0.1 + i * 0.16, ease: EASE }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            className="eyebrow mt-4 text-[0.72rem] leading-[2.05] tracking-[0.4em] text-ink md:mt-[min(1.95vw,1.75rem)] md:text-[min(1.32vw,1.25rem)]"
            initial={{ opacity: 0, y: 12 }}
            animate={play ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.9, delay: 0.5, ease: EASE }}
          >
            Timeless pieces
            <br />
            For a brighter you
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 14 }} animate={play ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.9, delay: 0.7, ease: EASE }}>
            <Link
              to="/shop"
              className="btn-shiny group mt-6 md:mt-[min(2.5vw,2.25rem)] md:gap-[min(1.7vw,1.5rem)] md:px-[min(3.33vw,3rem)] md:py-[min(1.25vw,1.15rem)] md:text-[min(1.2vw,1.1rem)]"
            >
              Shop now
              <ArrowRight strokeWidth={1.3} className="h-4 w-4 transition-transform md:h-[min(1.4vw,1.25rem)] md:w-[min(1.4vw,1.25rem)] duration-300 group-hover:translate-x-1.5" />
            </Link>
          </motion.div>
        </motion.div>

        {/* Leopard in a beret */}
        <motion.div
          className="relative mt-4 h-[340px] md:absolute md:bottom-[min(-1vw,-0.875rem)] md:left-[48.6%] md:mt-0 md:h-[calc(100%-min(1.1vw,1rem))]"
          style={{ y: leopardY }}
          initial={{ opacity: 0, x: 48, scale: 0.96, filter: "blur(6px)" }}
          animate={play ? { opacity: 1, x: 0, scale: 1, filter: "blur(0px)" } : undefined}
          transition={{ duration: 1.3, delay: 0.2, ease: EASE }}
        >
          <div className="h-full animate-float-soft [animation-delay:1.4s]">
            <img
              src={leopard}
              srcSet={`${leopardSmall} 600w, ${leopard} 1000w`}
              sizes="(max-width: 767px) 55vw, 40vw"
              ref={leopardRef}
              onLoad={() => setLeopardLoaded(true)}
              onError={() => setLeopardLoaded(true)}
              alt="A leopard wearing a pink beret and pearls, blowing a bubble"
              width={1000}
              height={1384}
              {...{ fetchpriority: "high" }}
              className="pointer-events-none h-full w-auto select-none object-contain object-bottom"
              draggable={false}
            />
          </div>
          <Sparkle className="left-[6%] top-[9%]" delay={1.8} />
          <Sparkle className="right-[2%] top-[2%]" delay={3.1} />
          <Sparkle className="left-[-6%] top-[38%]" delay={4.2} />
        </motion.div>

        {/* "Confidence looks good on you" + heart */}
        <motion.div
          className="pointer-events-none absolute left-[83.5%] top-[27%] hidden w-[12%] text-center md:block"
          initial={{ opacity: 0, rotate: -2, y: 8 }}
          animate={play ? { opacity: 1, rotate: -9, y: 0 } : undefined}
          transition={{ duration: 1, delay: 0.95, ease: EASE }}
        >
          <p className="font-display text-[min(1.2vw,1.1rem)] uppercase leading-[1.6] tracking-[0.16em] whitespace-nowrap text-ink/70">
            Confidence
            <br />
            looks good
            <br />
            on you
          </p>
          {play && <HeartDoodle className="mx-auto mt-[0.6em] text-[min(1.1vw,1rem)]" delay={1.4} />}
        </motion.div>
      </div>
    </section>
  );
};

const NewArrivals = () => {
  const { data: products, isLoading, isError, refetch } = useProducts();
  useSplashHold("home-products", !isLoading);
  const arrivals = useMemo(() => pickNewArrivals(products ?? []), [products]);

  return (
    <section className="bg-paper py-12 md:py-14" aria-labelledby="new-arrivals">
      <div className="mx-auto max-w-[1010px] px-5 md:px-6">
        <SectionTitle id="new-arrivals" title="New Arrivals" subtitle="Feminine styles for a brighter you" />
        <div className="mt-9 md:mt-11">
          {isLoading ? (
            <ProductGridSkeleton />
          ) : isError ? (
            <StatusMessage
              title="We couldn't load the collection"
              action={
                <button type="button" className="btn-outline-shiny" onClick={() => refetch()}>
                  Try again
                </button>
              }
            >
              Please check your connection and try again.
            </StatusMessage>
          ) : arrivals.length === 0 ? (
            <StatusMessage title="New pieces are on their way">Check back soon — something lovely is being stitched.</StatusMessage>
          ) : (
            <ProductGrid products={arrivals} showSale={false} className="md:gap-y-6" />
          )}
        </div>
      </div>
    </section>
  );
};

const Index = () => (
  <>
    <Hero />
    <NewArrivals />
  </>
);

export default Index;
