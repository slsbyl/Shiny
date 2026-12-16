import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import PageHeading from "@/components/layout/PageHeading";
import Reveal from "@/components/motion/Reveal";
import Paw from "@/components/brand/Paw";
import { useShippingInfo } from "@/hooks/useCatalog";
import { formatPrice } from "@/lib/format";
import { SOCIAL_LINKS } from "@/lib/constants";
import NotFound from "./NotFound";

/*
 * Customer-service pages. NOTE for the brand team: this copy is a starting draft and
 * should be checked against the real policies before launch.
 */

const Prose = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto max-w-[680px] space-y-5 font-serif text-[1.15rem] leading-relaxed text-ink/85 [&_h2]:eyebrow [&_h2]:mt-10 [&_h2]:text-[0.8rem] [&_h2]:tracking-[0.28em] [&_h2]:text-ink [&_a]:underline [&_a]:decoration-petal [&_a]:underline-offset-4 hover:[&_a]:text-rose">
    {children}
  </div>
);

const ShippingCopy = () => {
  const { freeShippingThreshold } = useShippingInfo();
  return (
    <Prose>
      <p>We deliver to every governorate in Egypt. The delivery fee for your area is shown at checkout before you confirm.</p>
      <h2>Free shipping</h2>
      <p>Orders of {formatPrice(freeShippingThreshold)} or more ship free — because you deserve it.</p>
      <h2>Delivery time</h2>
      <p>Most orders arrive within 2–5 working days. You will receive an email confirmation as soon as your order is placed.</p>
      <h2>Payment</h2>
      <p>Pay cash on delivery when your parcel arrives.</p>
    </Prose>
  );
};

const PAGES: Record<string, { title: string; subtitle: string; body: () => ReactNode }> = {
  about: {
    title: "About Shiny",
    subtitle: "Modesty makes a brighter you",
    body: () => (
      <Prose>
        <p>
          Shiny began with a simple belief: modest clothing can be soft, feminine and full of personality. Every piece is designed
          to be timeless — easy to wear, flattering to move in and made to be loved for many seasons.
        </p>
        <p>
          From satin dresses to everyday tops, we cut our collections for comfort and confidence, finished with the little details
          that make you feel your best. A touch of leopard, a blush of pink — and always, a brighter you.
        </p>
        <p>
          <Link to="/shop">Explore the collection</Link>
        </p>
      </Prose>
    ),
  },
  contact: {
    title: "Contact",
    subtitle: "We'd love to hear from you",
    body: () => (
      <Prose>
        <p>Questions about sizing, an order or a special request? Send us a message and the Shiny team will get back to you.</p>
        <h2>Message us</h2>
        <p>
          <a href={SOCIAL_LINKS.instagram} target="_blank" rel="noopener noreferrer">Instagram</a> ·{" "}
          <a href={SOCIAL_LINKS.facebook} target="_blank" rel="noopener noreferrer">Facebook</a> ·{" "}
          <a href={SOCIAL_LINKS.tiktok} target="_blank" rel="noopener noreferrer">TikTok</a>
        </p>
        <h2>About an order</h2>
        <p>Please include your order number from the confirmation email so we can help you faster.</p>
      </Prose>
    ),
  },
  shipping: { title: "Shipping", subtitle: "Delivered across Egypt", body: () => <ShippingCopy /> },
  returns: {
    title: "Returns",
    subtitle: "Shop with confidence",
    body: () => (
      <Prose>
        <h2>Changed your mind?</h2>
        <p>
          You can cancel an order yourself from your bag page within one hour of placing it, as long as it has not been prepared
          yet.
        </p>
        <h2>Exchanges</h2>
        <p>
          If something doesn't fit, contact us within 14 days of delivery and we'll help you exchange it. Items should be unworn,
          with their tags attached.
        </p>
      </Prose>
    ),
  },
  faq: {
    title: "FAQ",
    subtitle: "Good to know",
    body: () => (
      <Prose>
        <h2>How do I pick my size?</h2>
        <p>Each product lists the sizes available. If you're between sizes, we recommend sizing up for a relaxed, modest fit.</p>
        <h2>Can I try a piece on virtually?</h2>
        <p>
          Yes — open any product and choose “Virtual try-on”, or visit the <Link to="/virtual-try-on">try-on studio</Link>. Your photo
          is only used to create the preview.
        </p>
        <h2>How much is delivery?</h2>
        <p>It depends on your governorate and is shown at checkout. Larger orders ship free — see <Link to="/shipping">Shipping</Link>.</p>
        <h2>Where is my wishlist saved?</h2>
        <p>Hearted pieces are saved on this device, so you can come back to them any time.</p>
      </Prose>
    ),
  },
};

const InfoPage = () => {
  const { slug = "" } = useParams();
  const page = Object.prototype.hasOwnProperty.call(PAGES, slug) ? PAGES[slug] : undefined;
  if (!page) return <NotFound />;
  const Body = page.body;
  return (
    <>
      <PageHeading title={page.title} subtitle={page.subtitle} />
      <Reveal className="px-6 py-14 md:py-20">
        <Body />
        <Paw className="mx-auto mt-14 h-6 w-6 text-petal" />
      </Reveal>
    </>
  );
};

export default InfoPage;
