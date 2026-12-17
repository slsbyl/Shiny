import Paw from "@/components/brand/Paw";
import { useShippingInfo } from "@/hooks/useCatalog";
import { formatPrice } from "@/lib/format";
import Reveal from "@/components/motion/Reveal";

/**
 * The blush "FREE SHIPPING OVER 2000 EGP" band from the mockup. The threshold comes from the API.
 * Sized by screen width so phones show the same composition as desktop.
 */
const BandPaw = ({ side, delay }: { side: "left" | "right"; delay?: string }) => (
  // The wrapper centres the paw; the paw itself bobs (both need `transform`).
  <span className={`absolute top-1/2 -translate-y-1/2 ${side === "left" ? "left-[6%] md:left-[16%]" : "right-[6%] md:right-[16%]"}`} aria-hidden>
    <Paw className="block h-6 w-6 md:h-[min(4vw,3.6rem)] md:w-[min(4vw,3.6rem)] animate-paw-bob text-[#f2b4bf]" style={{ animationDelay: delay }} />
  </span>
);

const ShippingBand = () => {
  const { freeShippingThreshold } = useShippingInfo();
  return (
    <section aria-label="Shipping offer" className="relative overflow-hidden bg-blush">
      <div className="relative mx-auto flex max-w-[1080px] items-center justify-center px-[4%] py-6 md:py-[min(3vw,2.75rem)]">
        <BandPaw side="left" />
        <Reveal className="text-center">
          <p className="eyebrow whitespace-nowrap text-[0.82rem] tracking-[0.22em] md:text-[min(1.5vw,1.3rem)] md:tracking-[0.3em] text-ink">
            Free shipping over {formatPrice(freeShippingThreshold)}
          </p>
          <p className="eyebrow mt-1.5 whitespace-nowrap text-[0.6rem] tracking-[0.35em] md:mt-[min(0.7vw,0.625rem)] md:text-[min(0.75vw,0.66rem)] md:tracking-[0.5em] text-ink/80">
            Because you deserve it
          </p>
          <span aria-hidden className="mx-auto mt-3 block h-px w-12 md:mt-[min(1.1vw,1rem)] md:w-[min(5.5vw,5rem)] bg-ink/80" />
        </Reveal>
        <BandPaw side="right" delay="1.2s" />
      </div>
    </section>
  );
};

export default ShippingBand;
