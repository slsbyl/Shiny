import type { ReactNode } from "react";
import { motion } from "framer-motion";
import lockup from "@/assets/brand/shiny-logo-hijabi-fashion.webp";
import leopard from "@/assets/brand/shiny-leopard-cutout.webp";
import leopardSmall from "@/assets/brand/shiny-leopard-cutout-600.webp";

/** Split card used by every sign-in style page: brand panel on the left, form on the right. */
const AuthCard = ({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) => (
  <section className="leopard-paper px-4 py-10 md:py-16">
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto grid max-w-[940px] overflow-hidden border border-ink/10 bg-paper shadow-elevated md:grid-cols-2"
    >
      <div className="relative hidden flex-col items-center justify-between bg-blush/60 px-8 pt-10 md:flex">
        <img src={lockup} alt="Shiny — hijabi fashion" className="w-[70%]" />
        <img src={leopard} srcSet={`${leopardSmall} 600w, ${leopard} 1000w`} sizes="(max-width: 767px) 60vw, 300px" alt="" aria-hidden className="mt-6 w-[62%] animate-float-soft" />
      </div>
      <div className="px-6 py-10 sm:px-10 md:py-12">
        <h1 className="eyebrow text-xl tracking-[0.24em] text-ink md:text-2xl">{title}</h1>
        {subtitle && <p className="mt-3 font-serif text-lg text-ink/70">{subtitle}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-8 border-t border-ink/10 pt-6 text-center font-serif text-base text-ink/75">{footer}</div>}
      </div>
    </motion.div>
  </section>
);

export default AuthCard;
