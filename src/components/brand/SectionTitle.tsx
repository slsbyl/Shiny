import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** "— NEW ARRIVALS —" with the spaced subtitle underneath, as in the mockup. */
const SectionTitle = ({
  title,
  subtitle,
  className,
  id,
  as: Tag = "h2",
}: {
  title: string;
  subtitle?: string;
  className?: string;
  id?: string;
  as?: "h1" | "h2";
}) => (
  <div className={cn("text-center", className)}>
    <div className="flex items-center justify-center gap-6 md:gap-10">
      <motion.span
        aria-hidden
        className="hidden h-px w-24 origin-right bg-ink/30 sm:block md:w-44"
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      >
        <Tag id={id} className="eyebrow whitespace-nowrap text-[1.45rem] tracking-[0.24em] text-ink md:text-[1.9rem]">{title}</Tag>
      </motion.div>
      <motion.span
        aria-hidden
        className="hidden h-px w-24 origin-left bg-ink/30 sm:block md:w-44"
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
    {subtitle && (
      <motion.p
        className="eyebrow mt-3 px-4 text-[0.62rem] tracking-[0.3em] text-ink/80 md:text-[0.7rem] md:tracking-[0.42em]"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay: 0.25 }}
      >
        {subtitle}
      </motion.p>
    )}
  </div>
);

export default SectionTitle;
